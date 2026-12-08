import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { runAsAgent } from "@/lib/auth/agent-context";
import type { SessionUser } from "@/lib/auth/session";
import { isAdminPerfil, type ModuloKey } from "@/lib/auth/modules";
import { ERP_CATALOGO } from "./erp-catalog.generated";
import type { ErpMetodo, ErpOperacaoCatalogo, ErpOperacaoMeta } from "./erp-catalog-types";

/**
 * Operações genéricas do ERP via MCP: TUDO o que a interface faz passa pelas rotas
 * /api/erp/**; aqui o MCP chama essas mesmas rotas, em processo, com a sessão do usuário
 * dono da chave (AsyncLocalStorage → getSession). Assim cada operação aplica exatamente
 * as regras da tela: módulo, perfil admin, isolamento tenant/empresa, validações e
 * auditoria próprias do caso de uso. Nenhuma regra de negócio é duplicada.
 */

const METODOS_ESCRITA = ["POST", "PUT", "PATCH", "DELETE"] as const;
type MetodoEscrita = (typeof METODOS_ESCRITA)[number];

/** Teto do texto devolvido ao cliente MCP (respostas maiores são cortadas com aviso). */
const MAX_TEXTO = 120_000;
/** Teto de arquivo binário (PDF/ZIP) devolvido em base64. */
const MAX_BINARIO = 4 * 1024 * 1024;
/** Teto de cada arquivo enviado (upload multipart). */
const MAX_UPLOAD = 15 * 1024 * 1024;

type RotaCompilada = { op: ErpOperacaoCatalogo; re: RegExp; nomes: string[]; dinamicos: number };

const ROTAS: RotaCompilada[] = ERP_CATALOGO.map((op) => {
  const nomes: string[] = [];
  const partes = op.rota.split("/").map((seg) => {
    const m = /^\[(.+)\]$/.exec(seg);
    if (!m) return seg.replace(/[.*+?^${}()|\\]/g, "\\$&");
    nomes.push(m[1]);
    return "([^/]+)";
  });
  return { op, re: new RegExp(`^${partes.join("/")}$`), nomes, dinamicos: nomes.length };
})
  // Segmentos fixos antes dos dinâmicos: /clientes/novo ganha de /clientes/[id].
  .sort((a, b) => a.dinamicos - b.dinamicos);

export function normalizarCaminho(caminho: string): string {
  let p = caminho.trim();
  try {
    if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
  } catch {
    /* mantém */
  }
  p = p.split("?")[0].replace(/\/+$/, "");
  if (!p.startsWith("/")) p = `/${p}`;
  if (!p.startsWith("/api/erp")) p = `/api/erp${p}`;
  return p;
}

export function encontrarRota(caminho: string): { op: ErpOperacaoCatalogo; params: Record<string, string> } | null {
  const p = normalizarCaminho(caminho);
  for (const r of ROTAS) {
    const m = r.re.exec(p);
    if (!m) continue;
    const params: Record<string, string> = {};
    r.nomes.forEach((n, i) => {
      params[n] = decodeURIComponent(m[i + 1]);
    });
    return { op: r.op, params };
  }
  return null;
}

/* ----------------------------------------------------------------------------------- */
/* Catálogo                                                                            */
/* ----------------------------------------------------------------------------------- */

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Módulos (primeiro segmento após /api/erp) com a contagem de operações. */
export function resumoModulos(): Array<{ area: string; operacoes: number }> {
  const cont = new Map<string, number>();
  for (const op of ERP_CATALOGO) {
    const area = op.rota.split("/")[3] ?? "";
    cont.set(area, (cont.get(area) ?? 0) + Object.keys(op.metodos).length);
  }
  return [...cont.entries()].sort().map(([area, operacoes]) => ({ area, operacoes }));
}

export function listarOperacoes(input: {
  busca?: string;
  area?: string;
  metodo?: string;
  limite?: number;
  sessao: SessionUser;
}) {
  const termos = semAcento(input.busca ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const area = semAcento(input.area ?? "").replace(/^\/?(api\/erp\/)?/, "");
  const metodo = (input.metodo ?? "").toUpperCase();
  const limite = Math.min(Math.max(Number(input.limite) || 30, 1), 80);

  type Item = { metodo: string; rota: string; meta: ErpOperacaoMeta; pontos: number };
  const itens: Item[] = [];
  for (const op of ERP_CATALOGO) {
    if (area && !op.rota.startsWith(`/api/erp/${area}`)) continue;
    for (const [m, meta] of Object.entries(op.metodos) as Array<[ErpMetodo, ErpOperacaoMeta]>) {
      if (metodo && m !== metodo) continue;
      const alvo = semAcento(
        [op.rota, meta.descricao, meta.modulo ?? "", ...(meta.chama ?? []), ...(meta.corpo ?? []).map((c) => c.nome)].join(" ")
      );
      let pontos = 0;
      for (const t of termos) {
        if (!alvo.includes(t)) {
          pontos = -1;
          break;
        }
        pontos += semAcento(op.rota).includes(t) ? 3 : 1;
      }
      if (pontos < 0) continue;
      itens.push({ metodo: m, rota: op.rota, meta, pontos });
    }
  }
  itens.sort((a, b) => b.pontos - a.pontos || a.rota.localeCompare(b.rota));

  const permitido = (meta: ErpOperacaoMeta) =>
    (!meta.modulo || input.sessao.modulos.includes(meta.modulo as ModuloKey)) &&
    (!meta.admin || isAdminPerfil(input.sessao.perfilNome));

  return {
    total: itens.length,
    exibidas: Math.min(itens.length, limite),
    operacoes: itens.slice(0, limite).map((i) => ({
      metodo: i.metodo,
      rota: i.rota,
      ...i.meta,
      ...(permitido(i.meta) ? {} : { semPermissao: true })
    })),
    ...(itens.length === 0 ? { areas: resumoModulos() } : {})
  };
}

/* ----------------------------------------------------------------------------------- */
/* Execução                                                                            */
/* ----------------------------------------------------------------------------------- */

export type ArquivoUpload = { campo?: string; nome: string; tipo?: string; base64?: string; texto?: string };

export type ExecutarInput = {
  metodo: ErpMetodo;
  caminho: string;
  query?: Record<string, unknown>;
  corpo?: unknown;
  /** Campos de formulário (multipart) além dos arquivos. */
  campos?: Record<string, unknown>;
  arquivos?: ArquivoUpload[];
};

export type ExecutarResultado = {
  ok: boolean;
  status: number;
  rota: string;
  dados?: unknown;
  texto?: string;
  arquivo?: { nome?: string; tipo: string; bytes: number; base64?: string };
  aviso?: string;
  erro?: string;
};

function montarUrl(caminho: string, query?: Record<string, unknown>): URL {
  const url = new URL(normalizarCaminho(caminho), "http://xerp.mcp.interno");
  const original = caminho.includes("?") ? caminho.slice(caminho.indexOf("?") + 1) : "";
  if (original) new URLSearchParams(original).forEach((v, k) => url.searchParams.append(k, v));
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, String(x)));
    else url.searchParams.set(k, String(v));
  }
  return url;
}

function montarCorpo(input: ExecutarInput): { body?: BodyInit; headers: Record<string, string> } {
  if (input.metodo === "GET") return { headers: {} };
  if (input.arquivos?.length) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(input.campos ?? {})) {
      if (v === undefined || v === null) continue;
      fd.append(k, typeof v === "string" ? v : JSON.stringify(v));
    }
    for (const a of input.arquivos) {
      const bytes = a.base64 !== undefined ? Buffer.from(a.base64, "base64") : Buffer.from(a.texto ?? "", "utf8");
      if (bytes.length > MAX_UPLOAD) throw new Error(`Arquivo ${a.nome} excede ${MAX_UPLOAD / 1024 / 1024} MB.`);
      fd.append(a.campo || "file", new Blob([bytes], { type: a.tipo || "application/octet-stream" }), a.nome);
    }
    return { body: fd, headers: {} };
  }
  if (input.corpo === undefined) return { headers: {} };
  return {
    body: typeof input.corpo === "string" ? input.corpo : JSON.stringify(input.corpo),
    headers: { "content-type": "application/json" }
  };
}

function nomeDoArquivo(res: Response): string | undefined {
  const cd = res.headers.get("content-disposition") ?? "";
  const m = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(cd);
  if (!m) return undefined;
  try {
    return decodeURIComponent(m[1] ?? m[2]);
  } catch {
    return m[1] ?? m[2];
  }
}

async function lerResposta(res: Response, rota: string): Promise<ExecutarResultado> {
  const tipo = (res.headers.get("content-type") ?? "").toLowerCase();
  const base: ExecutarResultado = { ok: res.ok, status: res.status, rota };
  if (res.status === 204 || res.status === 202) return base;

  if (tipo.includes("application/json")) {
    const texto = await res.text();
    let dados: unknown = texto;
    try {
      dados = JSON.parse(texto);
    } catch {
      /* devolve como texto */
    }
    const erro =
      !res.ok && dados && typeof dados === "object" && "error" in dados ? String((dados as { error: unknown }).error) : undefined;
    if (texto.length > MAX_TEXTO) {
      return {
        ...base,
        texto: texto.slice(0, MAX_TEXTO),
        aviso: `Resposta com ${texto.length} caracteres cortada em ${MAX_TEXTO}. Use filtros/paginação da rota (query) para reduzir.`,
        ...(erro ? { erro } : {})
      };
    }
    return { ...base, dados, ...(erro ? { erro } : {}) };
  }

  const ehTexto = /^text\/|xml|csv|javascript|x-www-form-urlencoded/.test(tipo);
  const buf = Buffer.from(await res.arrayBuffer());
  const nome = nomeDoArquivo(res);
  if (ehTexto) {
    const texto = buf.toString("utf8");
    const arquivo = nome ? { nome, tipo, bytes: buf.length } : undefined;
    if (texto.length > MAX_TEXTO) {
      return {
        ...base,
        ...(arquivo ? { arquivo } : {}),
        texto: texto.slice(0, MAX_TEXTO),
        aviso: `Conteúdo com ${texto.length} caracteres cortado em ${MAX_TEXTO}.`
      };
    }
    return { ...base, ...(arquivo ? { arquivo } : {}), texto };
  }
  if (buf.length > MAX_BINARIO) {
    return {
      ...base,
      arquivo: { nome, tipo, bytes: buf.length },
      aviso: `Arquivo de ${buf.length} bytes excede o limite de ${MAX_BINARIO} para envio em base64; baixe-o pela interface do ERP.`
    };
  }
  return { ...base, arquivo: { nome, tipo: tipo || "application/octet-stream", bytes: buf.length, base64: buf.toString("base64") } };
}

/**
 * Executa uma operação do ERP como o usuário da sessão. GET é leitura; os demais métodos
 * escrevem e ficam registrados na auditoria (entidade "MCP", sem o corpo, que pode conter
 * dados sensíveis como certificado).
 */
export async function executarOperacao(
  sessao: SessionUser,
  chaveId: string,
  input: ExecutarInput
): Promise<ExecutarResultado> {
  const metodo = String(input.metodo || "").toUpperCase() as ErpMetodo;
  if (!["GET", ...METODOS_ESCRITA].includes(metodo)) {
    return { ok: false, status: 400, rota: input.caminho, erro: `Método inválido: ${input.metodo}.` };
  }
  if (!input.caminho || typeof input.caminho !== "string") {
    return { ok: false, status: 400, rota: "", erro: "Informe o caminho da operação (ex.: /api/erp/fiscal)." };
  }
  const achada = encontrarRota(input.caminho);
  if (!achada) {
    return {
      ok: false,
      status: 404,
      rota: normalizarCaminho(input.caminho),
      erro: "Operação não encontrada no catálogo. Use erp_listar_operacoes para descobrir a rota certa."
    };
  }
  const { op, params } = achada;
  const caminhoReal = normalizarCaminho(input.caminho);
  const mod = await op.carregar();
  const handler = mod[metodo];
  if (!handler || !op.metodos[metodo]) {
    return {
      ok: false,
      status: 405,
      rota: op.rota,
      erro: `A rota ${op.rota} não aceita ${metodo}. Métodos: ${Object.keys(op.metodos).join(", ")}.`
    };
  }

  let resultado: ExecutarResultado;
  try {
    const { body, headers } = montarCorpo({ ...input, metodo });
    const req = new NextRequest(montarUrl(input.caminho, input.query), {
      method: metodo,
      headers: { ...headers, "user-agent": "xerp-mcp", "x-xerp-origem": "mcp" },
      ...(body !== undefined ? { body } : {})
    });
    const res = await runAsAgent(sessao, async () => handler(req, { params }));
    resultado = await lerResposta(res, caminhoReal);
  } catch (e) {
    resultado = {
      ok: false,
      status: 500,
      rota: caminhoReal,
      erro: e instanceof Error ? e.message : "Falha ao executar a operação."
    };
  }

  if (metodo !== "GET" && sessao.scope) {
    await prisma.auditoria
      .create({
        data: {
          tenantId: sessao.scope.tenantId,
          empresaId: sessao.scope.empresaId,
          usuarioId: sessao.usuarioId,
          entidade: "MCP",
          entidadeId: chaveId,
          acao: `MCP_${metodo}`,
          payload: { rota: caminhoReal, status: resultado.status, ok: resultado.ok },
          userAgent: "xerp-mcp"
        }
      })
      .catch(() => undefined);
  }
  return resultado;
}

export function ehMetodoEscrita(m: string): m is MetodoEscrita {
  return (METODOS_ESCRITA as readonly string[]).includes(m.toUpperCase());
}
