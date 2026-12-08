import type { TenantScope } from "@/lib/auth/dev-session";
import type { AgentRole } from "@/domains/agent/types";
import { getTool, getToolsForRole, toMcpTools } from "@/domains/agent/tools/registry";
import { resolveSessionForUser } from "@/lib/auth/session";
import { ehMetodoEscrita, executarOperacao, listarOperacoes, resumoModulos } from "./erp-ops";
import type { ErpMetodo } from "./erp-catalog-types";

/**
 * Núcleo do servidor MCP (Model Context Protocol) sobre JSON-RPC 2.0.
 * Compartilhado pelos transportes stdio (Claude Desktop) e HTTP (remoto).
 *
 * Dois grupos de ferramentas:
 * 1. Curadas (src/domains/agent/tools/registry) — as mesmas do chat web, por `role`.
 * 2. Sistema completo (erp_listar_operacoes / erp_consultar / erp_executar) — qualquer
 *    operação das telas do ERP, executada pelas próprias rotas /api/erp/** com a sessão do
 *    usuário dono da chave. Só para chave GESTOR vinculada a um usuário.
 */

/** Versões do protocolo aceitas; respondemos a pedida pelo cliente quando suportada. */
const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "xerp", version: "1.1.0" };

const INSTRUCOES = `XERP — ERP brasileiro (fiscal, vendas, estoque, financeiro, compras, OS, SPED).
Para operar QUALQUER função do sistema (entrada de notas, manifestação, SPED, apurações, NF-e/NFC-e/NFS-e, MDF-e, financeiro, conciliação, cadastros, configurações):
1) erp_listar_operacoes com uma busca (ex.: "entrada xml", "sped", "cancelar nota", "conta pagar") para achar a rota, os parâmetros de query e os campos do corpo;
2) erp_consultar (GET) para ler;
3) erp_executar (POST/PUT/PATCH/DELETE) para alterar — antes, mostre ao usuário o que será feito e só envie confirmar=true após o "sim" explícito. Emissão, cancelamento, exclusão e envio à SEFAZ/Prefeitura são irreversíveis.
As permissões são as do usuário dono da chave. Valores monetários em reais; datas ISO (AAAA-MM-DD).`;

export type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

export type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
};

export type McpContext = {
  scope: TenantScope;
  role: AgentRole;
  /** Id da chave de API (auditoria). Ausente em contextos sem chave. */
  chaveId?: string;
  /** Usuário dono da chave — habilita as ferramentas do sistema completo. */
  usuarioId?: string | null;
};

function ok(id: JsonRpcRequest["id"], result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, result };
}
function err(id: JsonRpcRequest["id"], code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
function texto(id: JsonRpcRequest["id"], data: unknown, isError = false): JsonRpcResponse {
  return ok(id, { content: [{ type: "text", text: JSON.stringify(data) }], isError });
}

const OBJ_LIVRE = { type: "object", additionalProperties: true } as const;

/** Ferramentas do sistema completo (formato tools/list do MCP). */
const ERP_TOOLS = [
  {
    name: "erp_listar_operacoes",
    description:
      "Catálogo de TODAS as operações do ERP (as mesmas das telas). Busque por palavras (ex.: 'entrada xml', 'manifestar', 'sped gerar', 'nfse emitir', 'conciliacao ofx', 'conta pagar baixar') e/ou filtre por área (primeiro segmento: fiscal, entradas-fiscais, sped-fiscal, financeiro, vendas, produtos, clientes, compras, os, estoque, inventarios, mdfe, configuracoes…). Devolve método, rota, descrição, módulo exigido, parâmetros de query e campos do corpo. Sem resultados, lista as áreas.",
    inputSchema: {
      type: "object",
      properties: {
        busca: { type: "string", description: "Palavras-chave (sem acento também funciona). Todas precisam aparecer." },
        area: { type: "string", description: "Área/prefixo da rota, ex.: 'fiscal' ou 'financeiro/contas-pagar'." },
        metodo: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"] },
        limite: { type: "number", description: "Máximo de operações (padrão 30, máx. 80)." }
      }
    },
    annotations: { title: "Listar operações do ERP", readOnlyHint: true, openWorldHint: false }
  },
  {
    name: "erp_consultar",
    description:
      "Executa uma operação de LEITURA (GET) do ERP: listas, detalhes, relatórios, apurações, downloads (XML, PDF, SPED, CSV). Use a rota de erp_listar_operacoes trocando [id] pelo valor real (ex.: /api/erp/fiscal/abc123/xml). Arquivos binários voltam em base64; texto (XML/CSV/TXT) volta como texto.",
    inputSchema: {
      type: "object",
      properties: {
        caminho: { type: "string", description: "Rota com os ids preenchidos, ex.: /api/erp/entradas-fiscais/distribuicao" },
        query: { ...OBJ_LIVRE, description: "Parâmetros de query, ex.: { \"ano\": 2026, \"mes\": 11 }." }
      },
      required: ["caminho"]
    },
    annotations: { title: "Consultar o ERP", readOnlyHint: true, openWorldHint: false }
  },
  {
    name: "erp_executar",
    description:
      "Executa uma operação de ESCRITA do ERP (POST/PUT/PATCH/DELETE): importar XML de entrada, manifestar/importar NF-e da SEFAZ, processar entrada, emitir/cancelar NF-e/NFC-e/NFS-e/MDF-e, carta de correção, gerar SPED, fechar apuração, lançar/baixar contas, conciliar, cadastrar e configurar. FLUXO OBRIGATÓRIO: descreva ao usuário exatamente o que será feito (rota, dados principais, efeitos) e só chame com confirmar=true após a confirmação explícita dele. Corpo JSON em `corpo`; para upload (certificado, OFX, logotipo) use `arquivos` (+ `campos`). Toda execução fica na auditoria do ERP.",
    inputSchema: {
      type: "object",
      properties: {
        metodo: { type: "string", enum: ["POST", "PUT", "PATCH", "DELETE"] },
        caminho: { type: "string", description: "Rota com os ids preenchidos, ex.: /api/erp/fiscal/abc123/cancelar" },
        query: { ...OBJ_LIVRE, description: "Parâmetros de query (opcional)." },
        corpo: { description: "Corpo JSON da operação, com os campos indicados em erp_listar_operacoes." },
        campos: { ...OBJ_LIVRE, description: "Campos de formulário multipart (só com `arquivos`)." },
        arquivos: {
          type: "array",
          description: "Arquivos para upload multipart. Informe `base64` (binário) ou `texto` (XML/OFX).",
          items: {
            type: "object",
            properties: {
              campo: { type: "string", description: "Nome do campo do formulário (veja `multipart` no catálogo). Padrão: file." },
              nome: { type: "string", description: "Nome do arquivo, ex.: certificado.pfx" },
              tipo: { type: "string", description: "MIME type, ex.: application/x-pkcs12" },
              base64: { type: "string" },
              texto: { type: "string" }
            },
            required: ["nome"]
          }
        },
        confirmar: {
          type: "boolean",
          description: "OBRIGATÓRIO true — só após o usuário confirmar explicitamente esta operação."
        }
      },
      required: ["metodo", "caminho", "confirmar"]
    },
    annotations: { title: "Executar operação no ERP", readOnlyHint: false, destructiveHint: true, openWorldHint: true }
  }
];

function temSistemaCompleto(ctx: McpContext): boolean {
  return ctx.role === "GESTOR" && Boolean(ctx.usuarioId) && Boolean(ctx.chaveId);
}

async function chamarFerramentaErp(
  req: JsonRpcRequest,
  ctx: McpContext,
  nome: string,
  args: Record<string, unknown>
): Promise<JsonRpcResponse> {
  const sessao = await resolveSessionForUser(ctx.usuarioId as string, ctx.scope);
  if (!sessao) {
    return texto(
      req.id,
      { error: "O usuário dono desta chave não tem mais acesso a esta empresa (inativo, sem vínculo ou empresa bloqueada). Gere uma nova chave." },
      true
    );
  }

  if (nome === "erp_listar_operacoes") {
    return texto(
      req.id,
      listarOperacoes({
        busca: typeof args.busca === "string" ? args.busca : undefined,
        area: typeof args.area === "string" ? args.area : undefined,
        metodo: typeof args.metodo === "string" ? args.metodo : undefined,
        limite: typeof args.limite === "number" ? args.limite : undefined,
        sessao
      })
    );
  }

  const caminho = typeof args.caminho === "string" ? args.caminho : "";
  const query = args.query && typeof args.query === "object" ? (args.query as Record<string, unknown>) : undefined;

  if (nome === "erp_consultar") {
    const r = await executarOperacao(sessao, ctx.chaveId as string, { metodo: "GET", caminho, query });
    return texto(req.id, r, !r.ok);
  }

  // erp_executar
  const metodo = String(args.metodo ?? "").toUpperCase();
  if (!ehMetodoEscrita(metodo)) {
    return texto(req.id, { error: "metodo deve ser POST, PUT, PATCH ou DELETE (para leitura use erp_consultar)." }, true);
  }
  if (args.confirmar !== true) {
    return texto(
      req.id,
      { error: "Operação não executada: mostre ao usuário o que será feito e chame novamente com confirmar=true após a confirmação dele." },
      true
    );
  }
  const r = await executarOperacao(sessao, ctx.chaveId as string, {
    metodo: metodo as ErpMetodo,
    caminho,
    query,
    corpo: args.corpo,
    campos: args.campos && typeof args.campos === "object" ? (args.campos as Record<string, unknown>) : undefined,
    arquivos: Array.isArray(args.arquivos) ? (args.arquivos as never) : undefined
  });
  return texto(req.id, r, !r.ok);
}

/**
 * Processa uma requisição JSON-RPC do MCP. Retorna a resposta, ou `null` para
 * notificações (sem `id`), que não devem ser respondidas.
 */
export async function handleMcpRequest(
  req: JsonRpcRequest,
  ctx: McpContext
): Promise<JsonRpcResponse | null> {
  const isNotification = req.id === undefined || req.id === null;

  switch (req.method) {
    case "initialize": {
      const pedida = typeof req.params?.protocolVersion === "string" ? req.params.protocolVersion : "";
      return ok(req.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(pedida) ? pedida : PROTOCOL_VERSIONS[PROTOCOL_VERSIONS.length - 1],
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions: temSistemaCompleto(ctx)
          ? INSTRUCOES
          : "XERP — ERP brasileiro. Esta chave dá acesso às ferramentas básicas. Para operar o sistema completo, gere em Configurações → IA uma chave de Gestor (fica vinculada ao seu usuário)."
      });
    }

    case "notifications/initialized":
    case "ping":
      return isNotification ? null : ok(req.id, {});

    case "tools/list": {
      const curadas = toMcpTools(getToolsForRole(ctx.role));
      return ok(req.id, { tools: temSistemaCompleto(ctx) ? [...ERP_TOOLS, ...curadas] : curadas });
    }

    case "tools/call": {
      const params = req.params ?? {};
      const name = String(params.name ?? "");
      const args = (params.arguments as Record<string, unknown>) ?? {};

      if (ERP_TOOLS.some((t) => t.name === name)) {
        if (!temSistemaCompleto(ctx)) {
          return err(req.id, -32602, `Ferramenta indisponível para esta chave: ${name}. Gere uma chave de Gestor vinculada ao seu usuário.`);
        }
        try {
          return await chamarFerramentaErp(req, ctx, name, args);
        } catch (e) {
          return texto(req.id, { error: e instanceof Error ? e.message : "Falha na ferramenta." }, true);
        }
      }

      const tool = getTool(name);
      if (!tool || !tool.roles.includes(ctx.role)) {
        return err(req.id, -32602, `Ferramenta indisponível para o perfil: ${name}`);
      }
      try {
        const result = await tool.handler(ctx.scope, args);
        // MCP retorna `content` (texto) + `isError`. Serializamos o resultado em JSON.
        return texto(req.id, result.ok ? result.data : { error: result.error }, !result.ok);
      } catch (e) {
        return texto(req.id, { error: e instanceof Error ? e.message : "Falha na ferramenta." }, true);
      }
    }

    case "resources/list":
      return ok(req.id, { resources: [] });
    case "prompts/list":
      return ok(req.id, { prompts: [] });

    default:
      return isNotification ? null : err(req.id, -32601, `Método não suportado: ${req.method}`);
  }
}

/** Resumo das áreas (para documentação/testes). */
export { resumoModulos };
