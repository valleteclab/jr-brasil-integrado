import https from "node:https";
import { gunzipSync } from "node:zlib";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import type { AmbienteFiscal, Prisma } from "@prisma/client";
import { carregarCertificado } from "@/domains/fiscal/application/certificado-use-cases";
import { createAuditLog } from "@/lib/audit/audit-service";
import { buscarSuspeitasDuplicidade } from "@/domains/finance/application/buscar-duplicidade-use-cases";
import { getFiscalRuntimeConfig } from "@/domains/fiscal/application/fiscal-config-use-cases";
import { buildDanfse } from "@/domains/fiscal/providers/nacional/danfse";
import { pfxTlsOptions } from "@/domains/fiscal/providers/pfx-utils";

/**
 * Distribuição de NFS-e do Sistema Nacional (ADN — Ambiente de Dados Nacional).
 * GET https://adn.nfse.gov.br/contribuintes/DFe/{NSU} (mTLS com o A1) devolve, em lotes de até 50,
 * os DF-e do CNPJ — NFS-e EMITIDAS por ele (prestador) e RECEBIDAS como tomador — com o XML completo
 * (ArquivoXml em GZip+Base64). Sincroniza incrementalmente por NSU; respeita o throttling (HTTP 429,
 * ~1 lote por intervalo) parando a execução e retomando no ciclo seguinte. Substitui consulta manual
 * no portal nacional.
 */

const ADN: Record<AmbienteFiscal, string> = {
  PRODUCAO: "adn.nfse.gov.br",
  HOMOLOGACAO: "adn.producaorestrita.nfse.gov.br"
};

const MAX_LOTES_POR_EXECUCAO = 12; // ~600 docs por execução; o resto vem nos próximos ciclos

const onlyDigits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
const pickTag = (xml: string, tag: string): string | undefined =>
  new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1];

type AdnLote = {
  statusCode: number;
  status: string;
  docs: Array<{ nsu: number; chave: string | null; tipo: string | null; xml: string }>;
};

/** GET no ADN com mTLS (A1). Retorna o corpo bruto. */
function getAdn(host: string, path: string, cert: { pfx: Buffer; senha: string }): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve) => {
    const req = https.request(
      { hostname: host, path, method: "GET", ...pfxTlsOptions(cert), timeout: 20000,
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } },
      (res) => { let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => resolve({ statusCode: res.statusCode ?? 0, body: d })); }
    );
    req.on("error", (e) => resolve({ statusCode: 0, body: String(e) }));
    req.on("timeout", () => { req.destroy(); resolve({ statusCode: -1, body: "timeout" }); });
    req.end();
  });
}

/** GET binário no ADN (para o DANFSE PDF). */
function getAdnBinary(host: string, path: string, cert: { pfx: Buffer; senha: string }): Promise<{ statusCode: number; contentType: string; body: Buffer }> {
  return new Promise((resolve) => {
    const req = https.request(
      { hostname: host, path, method: "GET", ...pfxTlsOptions(cert), timeout: 25000,
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/pdf" } },
      (res) => { const ch: Buffer[] = []; res.on("data", (c) => ch.push(c)); res.on("end", () => resolve({ statusCode: res.statusCode ?? 0, contentType: String(res.headers["content-type"] ?? ""), body: Buffer.concat(ch) })); }
    );
    req.on("error", () => resolve({ statusCode: 0, contentType: "", body: Buffer.alloc(0) }));
    req.on("timeout", () => { req.destroy(); resolve({ statusCode: -1, contentType: "", body: Buffer.alloc(0) }); });
    req.end();
  });
}

/**
 * Consulta um lote do ADN a partir do último NSU sincronizado (0 = início).
 *
 * `cnpjConsulta` é obrigatório desde 03/11/2026: sem ele o ADN responde HTTP 400 com
 * StatusProcessamento REJEICAO, TipoConsulta "InscricaoCertificado" e a lista de erros VAZIA — a
 * distribuição para de chegar sem nenhuma mensagem que explique. Com o CNPJ da empresa (mesma raiz
 * do certificado) a consulta volta a ser por "CnpjBase", como era antes.
 */
async function consultarDfeNfse(
  ultNSU: bigint,
  cert: { pfx: Buffer; senha: string },
  ambiente: AmbienteFiscal,
  cnpjConsulta: string
): Promise<AdnLote> {
  const nsu = ultNSU.toString().padStart(15, "0");
  const query = cnpjConsulta ? `?cnpjConsulta=${cnpjConsulta}` : "";
  const res = await getAdn(ADN[ambiente], `/contribuintes/DFe/${nsu}${query}`, cert);
  if (res.statusCode < 200 || res.statusCode >= 300) {
    if (res.statusCode === 429) return { statusCode: res.statusCode, status: "THROTTLING", docs: [] };
    // Fim da fila: o ADN responde 404 + E2220 quando não há documento depois do NSU informado.
    // É o caso NORMAL de toda execução sem nota nova. Tratá-lo como erro fazia o log do cron
    // mostrar "ERRO" o tempo todo — e foi isso que escondeu por um mês o erro de verdade.
    if (res.statusCode === 404 && /E2220|NENHUM_DOCUMENTO/i.test(res.body)) {
      return { statusCode: res.statusCode, status: "NENHUM_DOCUMENTO_LOCALIZADO", docs: [] };
    }
    return { statusCode: res.statusCode, status: descreverErroAdn(res.statusCode, res.body), docs: [] };
  }
  let j: { StatusProcessamento?: string; LoteDFe?: Array<{ NSU: number; ChaveAcesso?: string; TipoDocumento?: string; ArquivoXml?: string }> };
  try { j = JSON.parse(res.body); } catch { return { statusCode: res.statusCode, status: "ERRO", docs: [] }; }
  const docs = (j.LoteDFe ?? []).map((it) => ({
    nsu: it.NSU,
    chave: it.ChaveAcesso ?? null,
    tipo: it.TipoDocumento ?? null,
    xml: it.ArquivoXml ? gunzipSync(Buffer.from(it.ArquivoXml, "base64")).toString("utf8") : ""
  }));
  return { statusCode: res.statusCode, status: j.StatusProcessamento ?? "", docs };
}

/**
 * Status de erro legível, com o código HTTP e o motivo que o ADN devolveu.
 *
 * Antes o erro virava só "ERRO": a distribuição ficou um mês parada (novembro/2026) e o log do
 * cron mostrava "ERRO" em todas as execuções, sem dizer por quê. Começa com "ERRO" para quem já
 * procura por essa palavra continuar achando.
 */
function descreverErroAdn(statusCode: number, body: string): string {
  if (statusCode === 0) return `ERRO conexão: ${body.slice(0, 120)}`;
  if (statusCode === -1) return "ERRO timeout";
  try {
    const j = JSON.parse(body) as {
      StatusProcessamento?: string;
      Erros?: Array<{ Codigo?: string; Descricao?: string }>;
    };
    const primeiro = j.Erros?.[0];
    const motivo = primeiro ? `${primeiro.Codigo ?? ""} ${primeiro.Descricao ?? ""}`.trim() : j.StatusProcessamento ?? "";
    return `ERRO HTTP ${statusCode}${motivo ? ` ${motivo}` : ""}`.slice(0, 200);
  } catch {
    return `ERRO HTTP ${statusCode}`;
  }
}

/** Extrai os campos de exibição de uma NFS-e (do XML <NFSe>) e o papel do CNPJ informado. */
function parseNfse(xml: string, cnpjEmpresa: string) {
  const chave = (/<infNFSe[^>]*\bId="NFS(\d{50})"/.exec(xml)?.[1] ?? onlyDigits(pickTag(xml, "chNFSe"))) || null;
  const nNFSe = pickTag(xml, "nNFSe") ?? null;
  const emitBloco = /<emit>([\s\S]*?)<\/emit>/.exec(xml)?.[1] ?? "";
  const emitDoc = onlyDigits(pickTag(emitBloco, "CNPJ") ?? pickTag(emitBloco, "CPF"));
  const emitNome = pickTag(emitBloco, "xNome") ?? null;
  const tomaBloco = /<toma>([\s\S]*?)<\/toma>/.exec(xml)?.[1] ?? "";
  const tomaDoc = onlyDigits(pickTag(tomaBloco, "CNPJ") ?? pickTag(tomaBloco, "CPF"));
  const tomaNome = pickTag(tomaBloco, "xNome") ?? null;
  const valor = pickTag(xml, "vLiq") ?? pickTag(xml, "vServ") ?? pickTag(xml, "vServPrest");
  const dataStr = pickTag(xml, "dhProc") ?? pickTag(xml, "dhEmi");
  const papel = emitDoc === cnpjEmpresa ? "PRESTADOR" : tomaDoc === cnpjEmpresa ? "TOMADOR" : "OUTRO";
  return {
    chave,
    nNFSe,
    emitenteDocumento: emitDoc || null,
    emitenteNome: emitNome,
    tomadorDocumento: tomaDoc || null,
    tomadorNome: tomaNome,
    valor: valor ? Number(valor) : null,
    dataEmissao: dataStr ? new Date(dataStr) : null,
    papel
  };
}

export type NfseDistribuicaoResultado = {
  status: string;
  lotes: number;
  novos: number;
  prestador: number;
  tomador: number;
  ultimoNsu: string;
};

/**
 * Sincroniza a distribuição de NFS-e da empresa (provedor NACIONAL). Itera lotes do ADN a partir do
 * último NSU salvo, faz upsert dos documentos e atualiza o ponteiro. Idempotente; para no throttling.
 */
export async function syncNfseDistribution(scope: TenantScope, options?: { fromStart?: boolean }): Promise<NfseDistribuicaoResultado> {
  const runtime = await getFiscalRuntimeConfig(scope).catch(() => null);
  const cnpjEmpresa = onlyDigits(runtime?.emitter?.cnpj);
  const ambiente: AmbienteFiscal = runtime?.ambiente ?? "PRODUCAO";
  const cert = runtime?.certificado ?? (await carregarCertificado(scope).catch(() => null));
  if (!cert?.pfx) {
    return { status: "SEM_CERTIFICADO", lotes: 0, novos: 0, prestador: 0, tomador: 0, ultimoNsu: "0" };
  }

  const cfg = await prisma.configuracaoFiscal.findUnique({ where: { empresaId: scope.empresaId }, select: { nfseDistNsu: true } });
  let ultNSU = options?.fromStart ? 0n : BigInt(cfg?.nfseDistNsu || "0");

  let lotes = 0, novos = 0, prestador = 0, tomador = 0, status = "";
  for (let i = 0; i < MAX_LOTES_POR_EXECUCAO; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1500)); // espaça as chamadas (throttling do ADN)
    const lote = await consultarDfeNfse(ultNSU, cert, ambiente, cnpjEmpresa);
    status = lote.status;
    if (lote.status === "THROTTLING" || !lote.docs.length) break;
    lotes++;

    const dados = lote.docs.map((d) => {
      const isNfse = (d.tipo ?? "").toUpperCase() === "NFSE";
      const info = isNfse && d.xml ? parseNfse(d.xml, cnpjEmpresa) : null;
      if (info?.papel === "PRESTADOR") prestador++;
      else if (info?.papel === "TOMADOR") tomador++;
      return {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        ambiente,
        nsu: String(d.nsu),
        chaveAcesso: d.chave ?? info?.chave ?? null,
        nNFSe: info?.nNFSe ?? null,
        tipoDocumento: d.tipo ?? null,
        papel: info?.papel ?? null,
        emitenteDocumento: info?.emitenteDocumento ?? null,
        emitenteNome: info?.emitenteNome ?? null,
        tomadorDocumento: info?.tomadorDocumento ?? null,
        tomadorNome: info?.tomadorNome ?? null,
        valor: info?.valor ?? null,
        dataEmissao: info?.dataEmissao ?? null,
        payload: { xml: d.xml } as Prisma.InputJsonValue
      };
    });
    // skipDuplicates: o NSU é único por empresa — protege contra reprocesso/sobreposição de lote.
    const ins = await prisma.distribuicaoNfseDocumento.createMany({ data: dados, skipDuplicates: true });
    novos += ins.count;

    ultNSU = BigInt(Math.max(...lote.docs.map((d) => d.nsu)));
    if (lote.status !== "DOCUMENTOS_LOCALIZADOS") break;
  }

  await prisma.configuracaoFiscal.update({
    where: { empresaId: scope.empresaId },
    data: { nfseDistNsu: ultNSU.toString(), nfseDistSyncEm: new Date() }
  }).catch(() => undefined);

  return { status, lotes, novos, prestador, tomador, ultimoNsu: ultNSU.toString() };
}

/** Lista os documentos de distribuição de NFS-e da empresa (mais recentes primeiro). */
export async function listNfseDistributionDocuments(scope: TenantScope, papel?: "PRESTADOR" | "TOMADOR") {
  const docs = await prisma.distribuicaoNfseDocumento.findMany({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, tipoDocumento: "NFSE", ...(papel ? { papel } : {}) },
    orderBy: [{ dataEmissao: "desc" }, { criadoEm: "desc" }],
    take: 300,
    select: {
      id: true, nsu: true, chaveAcesso: true, nNFSe: true, papel: true,
      emitenteNome: true, emitenteDocumento: true, tomadorNome: true, tomadorDocumento: true,
      valor: true, dataEmissao: true, status: true, notaFiscalId: true, contaPagarId: true
    }
  });
  return docs.map((d) => ({
    ...d,
    valor: Number(d.valor ?? 0),
    dataEmissao: d.dataEmissao?.toISOString() ?? null
  }));
}

export type ImportarNfseDespesaInput = {
  vencimento?: string | null;
  formaPagamento?: string | null;
  contaBancariaId?: string | null;
  classificacaoId?: string | null;
  descricao?: string | null;
  /** Usuário viu as suspeitas de duplicidade e confirmou que é outra despesa. */
  confirmarMesmoComDuplicidade?: boolean;
  /** Em vez de criar outra conta, amarra esta NFS-e a uma despesa que já existe. */
  vincularContaPagarId?: string | null;
};

/**
 * Importa uma NFS-e RECEBIDA (tomador) como DESPESA: gera a ContaPagar com forma de pagamento,
 * conta/cartão do cadastro e classificação financeira (plano gerencial) escolhidos na tela.
 * Vincula ao fornecedor pelo CNPJ do prestador quando já cadastrado. Idempotente por documento.
 */
export async function importarNfseComoDespesa(scope: TenantScope, docId: string, input: ImportarNfseDespesaInput) {
  const doc = await prisma.distribuicaoNfseDocumento.findFirst({
    where: { id: docId, tenantId: scope.tenantId, empresaId: scope.empresaId }
  });
  if (!doc) throw new Error("NFS-e não encontrada na distribuição.");
  if (doc.papel !== "TOMADOR") throw new Error("Só NFS-e RECEBIDAS (tomador) viram despesa — esta foi emitida pela própria empresa.");
  if (doc.contaPagarId) {
    return { contaPagarId: doc.contaPagarId, alreadyImported: true };
  }
  const valor = Number(doc.valor ?? 0);
  if (valor <= 0) throw new Error("NFS-e sem valor — não é possível lançar a despesa.");

  const vencimento = input.vencimento
    ? new Date(`${input.vencimento.slice(0, 10)}T12:00:00.000Z`)
    : doc.dataEmissao ?? new Date();
  if (Number.isNaN(vencimento.getTime())) throw new Error("Informe um vencimento válido.");

  // Valida vínculos multi-tenant (conta financeira e classificação da própria empresa).
  const contaBancariaId = input.contaBancariaId?.trim() || null;
  if (contaBancariaId) {
    const conta = await prisma.contaBancaria.findFirst({
      where: { id: contaBancariaId, tenantId: scope.tenantId, empresaId: scope.empresaId },
      select: { id: true }
    });
    if (!conta) throw new Error("Conta financeira informada não pertence a esta empresa.");
  }
  const classificacaoId = input.classificacaoId?.trim() || null;
  if (classificacaoId) {
    const classificacao = await prisma.classificacaoFinanceira.findFirst({
      where: { id: classificacaoId, tenantId: scope.tenantId, empresaId: scope.empresaId },
      select: { id: true }
    });
    if (!classificacao) throw new Error("Classificação financeira informada não pertence a esta empresa.");
  }

  // Fornecedor pelo CNPJ/CPF do prestador. Se ainda não existe, CADASTRA com o que a nota traz:
  // antes a despesa nascia órfã (sem fornecedor), e quem conferia o pagamento não sabia para quem
  // pagou. O documento é a chave única por empresa, então o upsert não duplica nem em concorrência.
  const prestadorDoc = onlyDigits(doc.emitenteDocumento);
  const fornecedor = prestadorDoc
    ? await prisma.fornecedor.upsert({
        where: {
          tenantId_empresaId_documento: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            documento: prestadorDoc
          }
        },
        update: {},
        create: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          documento: prestadorDoc,
          // Sem nome na nota, o documento serve de identificação até alguém completar o cadastro.
          razaoSocial: doc.emitenteNome?.trim() || `Prestador ${prestadorDoc}`,
          observacoes: "Cadastrado automaticamente a partir de uma NFS-e recebida."
        },
        select: { id: true }
      })
    : null;

  const descricao =
    input.descricao?.trim() ||
    `NFS-e ${doc.nNFSe || onlyDigits(doc.chaveAcesso) || doc.nsu} - ${doc.emitenteNome || "prestador não informado"}`;

  // A mesma despesa costuma entrar por dois caminhos: o extrato (conciliação) e a nota. Antes de
  // criar outra conta a pagar, procura uma que já represente este gasto.
  if (!input.vincularContaPagarId && !input.confirmarMesmoComDuplicidade) {
    const suspeitas = await buscarSuspeitasDuplicidade(scope, {
      valor,
      data: vencimento,
      descricao,
      fornecedorId: fornecedor?.id ?? null
    });
    if (suspeitas.length) {
      const erro = new Error(
        `Esta despesa provavelmente já está lançada: "${suspeitas[0].descricao}" ` +
          `(${suspeitas[0].motivos.join(", ")}). Vincule a NFS-e a ela ou confirme que são gastos diferentes.`
      ) as Error & { suspeitas?: typeof suspeitas };
      erro.suspeitas = suspeitas;
      throw erro;
    }
  }

  // Vincular: a despesa já existe (veio do extrato, por exemplo) e só faltava o documento fiscal.
  if (input.vincularContaPagarId) {
    const existente = await prisma.contaPagar.findFirst({
      where: { id: input.vincularContaPagarId, tenantId: scope.tenantId, empresaId: scope.empresaId },
      select: { id: true, fornecedorId: true }
    });
    if (!existente) throw new Error("Conta a pagar informada para o vínculo não foi encontrada.");
    return prisma.$transaction(async (tx) => {
      // Aproveita para completar o fornecedor, que o lançamento do extrato não tem.
      if (!existente.fornecedorId && fornecedor?.id) {
        await tx.contaPagar.update({ where: { id: existente.id }, data: { fornecedorId: fornecedor.id } });
      }
      await tx.distribuicaoNfseDocumento.update({
        where: { id: doc.id },
        data: { contaPagarId: existente.id, status: "IMPORTADO" }
      });
      await createAuditLog(tx, {
        scope,
        entidade: "DistribuicaoNfseDocumento",
        entidadeId: doc.id,
        acao: "NFSE_VINCULADA_DESPESA_EXISTENTE",
        payload: { contaPagarId: existente.id, valor, prestador: doc.emitenteNome }
      });
      return { contaPagarId: existente.id, vinculado: true };
    });
  }

  return prisma.$transaction(async (tx) => {
    const contaPagar = await tx.contaPagar.create({
      data: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        ambiente: scope.ambiente ?? "HOMOLOGACAO",
        fornecedorId: fornecedor?.id ?? null,
        descricao,
        numeroDocumento: doc.nNFSe || null,
        formaPagamento: input.formaPagamento?.trim() || null,
        contaBancariaId,
        classificacaoId,
        origem: "NFSE",
        vencimento,
        valor,
        status: "ABERTO"
      }
    });
    await tx.distribuicaoNfseDocumento.update({
      where: { id: doc.id },
      data: { contaPagarId: contaPagar.id, status: "IMPORTADO" }
    });
    await createAuditLog(tx, {
      scope,
      entidade: "DistribuicaoNfseDocumento",
      entidadeId: doc.id,
      acao: "NFSE_IMPORTADA_DESPESA",
      payload: { contaPagarId: contaPagar.id, valor, prestador: doc.emitenteNome, classificacaoId }
    });
    return { contaPagarId: contaPagar.id, alreadyImported: false };
  });
}

/**
 * Baixa o XML ou o DANFSE (PDF) de uma NFS-e da distribuição. O XML já está salvo no payload; o PDF
 * usa o DANFSE oficial do ADN (pela chave, mTLS) com fallback para o gerado a partir do XML local.
 */
export async function downloadNfseDistribuido(
  scope: TenantScope,
  docId: string,
  kind: "pdf" | "xml"
): Promise<{ contentType: string; body: Buffer; filename: string }> {
  const doc = await prisma.distribuicaoNfseDocumento.findFirst({
    where: { id: docId, tenantId: scope.tenantId, empresaId: scope.empresaId },
    select: { chaveAcesso: true, nNFSe: true, ambiente: true, payload: true }
  });
  if (!doc) throw new Error("NFS-e não encontrada na distribuição.");
  const payloadXml = (doc.payload as { xml?: unknown } | null)?.xml;
  const xml = typeof payloadXml === "string" ? payloadXml : "";
  const nome = doc.nNFSe || onlyDigits(doc.chaveAcesso) || "nfse";

  if (kind === "xml") {
    if (!xml) throw new Error("XML da NFS-e não disponível.");
    return { contentType: "application/xml", body: Buffer.from(xml, "utf8"), filename: `NFSE-${nome}.xml` };
  }

  if (!doc.chaveAcesso) throw new Error("NFS-e sem chave de acesso para gerar o DANFSE.");
  const config = await getFiscalRuntimeConfig(scope).catch(() => null);
  const cert = config?.certificado ?? (await carregarCertificado(scope).catch(() => null));
  const chave = onlyDigits(doc.chaveAcesso);

  // 1) DANFSE PDF oficial do ADN (pela chave, mTLS) — 3x para 502/503/504 transitório.
  if (cert?.pfx) {
    for (let i = 0; i < 3; i++) {
      const pdf = await getAdnBinary(ADN[doc.ambiente], `/danfse/${chave}`, cert);
      if (pdf.statusCode >= 200 && pdf.statusCode < 300 && pdf.body.subarray(0, 4).toString("latin1") === "%PDF") {
        return { contentType: "application/pdf", body: pdf.body, filename: `NFSE-${nome}.pdf` };
      }
      if (![502, 503, 504].includes(pdf.statusCode)) break;
      if (i < 2) await new Promise((r) => setTimeout(r, 1200));
    }
  }

  // 2) Fallback: DANFSE gerado a partir do XML que já temos (HTML printable) — sempre disponível.
  if (xml) {
    const d = buildDanfse(xml, { logoDataUrl: config?.logotipoInfo ?? undefined });
    return { contentType: d.contentType, body: d.body, filename: d.filename || `NFSE-${nome}.html` };
  }
  throw new Error("Não foi possível gerar o DANFSE (sem PDF do ADN nem XML local).");
}
