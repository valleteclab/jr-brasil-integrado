/**
 * SIMULAÇÃO do agente operador com notas realistas, na empresa do seed (JR Brasil Peças, BA,
 * Simples Nacional). Usa os mesmos casos de uso do sistema — nada é atalho de teste:
 *
 *   Dia 1  Primeira compra de um distribuidor de SP (fornecedor novo): o agente importa, sugere,
 *          mas NÃO lança (não conhece o fornecedor) → pendência. Uma pessoa confere na tela
 *          (vincula os itens aos produtos e confirma "revenda") e lança. O sistema aprende.
 *   Dia 2  Chegam mais notas:
 *          - recompra do mesmo distribuidor → o agente lança sozinho (CFOP 2102/2403, estoque, contas a pagar);
 *          - papelaria de BA com regra De/Para "uso e consumo" → lança sozinho (CFOP 1556, sem estoque);
 *          - distribuidor com item nunca visto → pendência;
 *          - nota acima do teto → pendência;
 *          - nota de transporte (empresa não é destinatária) → erro, não vira entrada.
 *          Antes de lançar, o agente passa um ciclo em modo "só observar" nessas mesmas notas: diz o
 *          que faria (vínculo, finalidade, CFOP de cada item) sem gravar nada.
 *          No fim, uma pessoa clica em "Confirmar e lançar" na NF 1003 (o rolamento vira produto novo).
 *
 * Uso:
 *   npx tsx scripts/simular-agente-operador.ts            roda e imprime o relatório
 *   npx tsx scripts/simular-agente-operador.ts --manter   roda e DEIXA os dados para ver nas telas
 *   npx tsx scripts/simular-agente-operador.ts --limpar   só remove os dados de uma simulação anterior
 *   ... --manter --sem-confirmar   deixa a NF 1003 pendente, para testar "Confirmar e lançar" no painel
 * Requer DATABASE_URL e o seed. Os dados levam o prefixo "SIM" e são removidos por --limpar.
 */
import { writeFileSync } from "node:fs";
import { prisma } from "../src/lib/db/prisma";
import type { TenantScope } from "../src/lib/auth/dev-session";
import * as ag from "../src/domains/agente-operador/agente-operador-use-cases";
import { processFiscalEntry, updateFiscalEntryItemLinks } from "../src/domains/products/application/fiscal-entry-use-cases";

const FORN_SP = { cnpj: "45987321000155", nome: "SIM Distribuidora Agro Paulista Ltda", uf: "SP" };
const FORN_BA = { cnpj: "33444555000172", nome: "SIM Papelaria Barreiras Ltda", uf: "BA" };
const TRANSP = { cnpj: "22777888000190", nome: "SIM Atacado Nordeste Ltda", uf: "PE" };

type ItemXml = { cod: string; desc: string; ncm: string; cfop: string; qtd: number; vun: number; icms: string };
const ICMS_SN = `<ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102>`;
const ICMS_ST = `<ICMS10><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>0.00</vBC><pICMS>12.00</pICMS><vICMS>0.00</vICMS><modBCST>4</modBCST><vBCST>0.00</vBCST><pICMSST>20.50</pICMSST><vICMSST>0.00</vICMSST></ICMS10>`;
const ICMS_NORMAL = `<ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>0.00</vBC><pICMS>12.00</pICMS><vICMS>0.00</vICMS></ICMS00>`;

function chave(uf: string, cnpj: string, numero: number) {
  const cUF = { SP: "35", BA: "29", PE: "26" }[uf] ?? "29";
  return `${cUF}2612${cnpj}55001${String(numero).padStart(9, "0")}1${String(numero).padStart(8, "0")}`.slice(0, 43) + "0";
}

function xmlNfe(args: {
  emit: { cnpj: string; nome: string; uf: string };
  dest: string;
  numero: number;
  itens: ItemXml[];
  dups: Array<{ venc: string; valor?: number }>;
}) {
  const total = Math.round(args.itens.reduce((t, i) => t + i.qtd * i.vun, 0) * 100) / 100;
  const det = args.itens
    .map(
      (i, n) =>
        `<det nItem="${n + 1}"><prod><cProd>${i.cod}</cProd><cEAN>SEM GTIN</cEAN><xProd>${i.desc}</xProd><NCM>${i.ncm}</NCM><CFOP>${i.cfop}</CFOP><uCom>UN</uCom><qCom>${i.qtd}</qCom><vUnCom>${i.vun.toFixed(2)}</vUnCom><vProd>${(i.qtd * i.vun).toFixed(2)}</vProd><cEANTrib>SEM GTIN</cEANTrib><uTrib>UN</uTrib><qTrib>${i.qtd}</qTrib></prod><imposto><ICMS>${i.icms}</ICMS></imposto></det>`
    )
    .join("");
  const parcela = Math.round((total / args.dups.length) * 100) / 100;
  const dups = args.dups
    .map((d, n) => {
      const valor = n === args.dups.length - 1 ? Math.round((total - parcela * (args.dups.length - 1)) * 100) / 100 : parcela;
      return `<dup><nDup>${String(n + 1).padStart(3, "0")}</nDup><dVenc>${d.venc}</dVenc><vDup>${valor.toFixed(2)}</vDup></dup>`;
    })
    .join("");
  const ch = chave(args.emit.uf, args.emit.cnpj, args.numero);
  return {
    chave: ch,
    total,
    xml: `<?xml version="1.0" encoding="UTF-8"?><nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${ch}" versao="4.00"><ide><natOp>VENDA DE MERCADORIA</natOp><mod>55</mod><serie>1</serie><nNF>${args.numero}</nNF><dhEmi>${new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 19)}-03:00</dhEmi><tpNF>1</tpNF></ide><emit><CNPJ>${args.emit.cnpj}</CNPJ><xNome>${args.emit.nome}</xNome><enderEmit><UF>${args.emit.uf}</UF></enderEmit></emit><dest><CNPJ>${args.dest}</CNPJ><xNome>JR BRASIL PECAS</xNome></dest>${det}<total><ICMSTot><vProd>${total.toFixed(2)}</vProd><vNF>${total.toFixed(2)}</vNF></ICMSTot></total><cobr>${dups}</cobr></infNFe></NFe></nfeProc>`
  };
}

function venc(dias: number) {
  return new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
}

async function receberNaDistribuicao(scope: TenantScope, nota: ReturnType<typeof xmlNfe>, emit: { nome: string; cnpj: string }, numero: number) {
  // Exatamente como o cron de distribuição grava um procNFe baixado da SEFAZ.
  return prisma.distribuicaoNfeDocumento.create({
    data: {
      ...scope,
      acbrDocumentoId: `SIM-${numero}`,
      ambiente: "PRODUCAO",
      nsu: `SIM-${numero}`,
      schema: "procNFe_v4.00.xsd",
      tipoDocumento: "procNFe_v4.00.xsd",
      chaveAcesso: nota.chave,
      resumo: false,
      valorNfe: nota.total,
      dataEmissao: new Date(),
      dataRecebimento: new Date(),
      emitenteDocumento: emit.cnpj,
      emitenteNome: emit.nome,
      status: "LISTADO",
      payload: { xml: nota.xml, tipo: "nfeCompleta" }
    }
  });
}

async function limpar(scope: TenantScope) {
  const forns = await prisma.fornecedor.findMany({ where: { ...scope, documento: { in: [FORN_SP.cnpj, FORN_BA.cnpj, TRANSP.cnpj] } }, select: { id: true } });
  const fids = forns.map((f) => f.id);
  const docs = await prisma.distribuicaoNfeDocumento.findMany({ where: { ...scope, acbrDocumentoId: { startsWith: "SIM-" } }, select: { id: true } });
  const entradas = await prisma.entradaFiscal.findMany({ where: { ...scope, fornecedorId: { in: fids } }, select: { id: true, xmlImportacaoId: true } });
  const eids = entradas.map((e) => e.id);
  const movs = await prisma.estoqueMovimento.findMany({ where: { ...scope, documentoId: { in: eids } }, select: { produtoId: true, depositoId: true, quantidade: true, id: true } });
  // Devolve o saldo do que a simulação movimentou e apaga os movimentos dela.
  for (const m of movs) {
    await prisma.estoqueSaldo.updateMany({
      where: { ...scope, produtoId: m.produtoId, depositoId: m.depositoId, controleKey: "SEM_CONTROLE" },
      data: { quantidade: { decrement: m.quantidade } }
    });
  }
  await prisma.estoqueMovimento.deleteMany({ where: { id: { in: movs.map((m) => m.id) } } });
  await prisma.agenteOperadorAtividade.deleteMany({ where: { ...scope, entidadeId: { in: [...eids, ...docs.map((d) => d.id)] } } });
  await prisma.distribuicaoNfeDocumento.deleteMany({ where: { id: { in: docs.map((d) => d.id) } } });
  await prisma.contaPagar.deleteMany({ where: { ...scope, entradaFiscalId: { in: eids } } });
  const itens = await prisma.entradaFiscalItem.findMany({ where: { entradaFiscalId: { in: eids } }, select: { id: true, produtoId: true } });
  // Produtos que nasceram na simulação ("Confirmar e lançar" com item novo): não são do seed.
  const novos = await prisma.produto.findMany({
    where: { ...scope, id: { in: itens.map((i) => i.produtoId).filter((x): x is string => Boolean(x)) }, sku: { notIn: ["FLT-2201", "COR-3310", "BAT-7700"] } },
    select: { id: true }
  });
  await prisma.entradaFiscalItemImposto.deleteMany({ where: { entradaFiscalItemId: { in: itens.map((i) => i.id) } } });
  await prisma.entradaFiscalItem.deleteMany({ where: { entradaFiscalId: { in: eids } } });
  await prisma.entradaFiscalParcela.deleteMany({ where: { entradaFiscalId: { in: eids } } });
  await prisma.entradaFiscal.deleteMany({ where: { id: { in: eids } } });
  await prisma.xmlImportacao.deleteMany({ where: { id: { in: entradas.map((e) => e.xmlImportacaoId).filter((x): x is string => Boolean(x)) } } });
  await prisma.regraFinalidadeEntrada.deleteMany({ where: { tenantId: scope.tenantId, nome: { startsWith: "SIM " } } });
  await prisma.produtoFornecedor.deleteMany({ where: { fornecedorId: { in: fids } } });
  for (const { id } of novos) {
    await prisma.estoqueSaldo.deleteMany({ where: { produtoId: id } });
    await prisma.produtoFiscal.deleteMany({ where: { produtoId: id } });
    await prisma.produto.delete({ where: { id } }).catch(() => undefined);
  }
  await prisma.fornecedor.deleteMany({ where: { id: { in: fids } } });
  // Finalidade aprendida pelos produtos do seed na simulação.
  await prisma.produtoFiscal.updateMany({
    where: { ...scope, produto: { sku: { in: ["FLT-2201", "COR-3310", "BAT-7700"] } } },
    data: { finalidadePadrao: null }
  });
  await prisma.agenteOperadorConfig.deleteMany({ where: { empresaId: scope.empresaId } });
  await prisma.tenant.update({ where: { id: scope.tenantId }, data: { agenteOperadorHabilitado: false } });
}

type LinhaItem = {
  nota: string;
  item: string;
  cfopFornecedor: string;
  vinculo: string;
  confianca: number;
  finalidade: string;
  origemFinalidade: string;
  cfopEntrada: string;
  estoque: string;
};

async function retratoEntrada(scope: TenantScope, chaveAcesso: string) {
  const e = await prisma.entradaFiscal.findFirst({
    where: { ...scope, chaveAcesso },
    include: {
      itens: { orderBy: { itemNumero: "asc" }, include: { produto: { select: { sku: true } } } },
      contasPagar: { orderBy: { vencimento: "asc" }, select: { valor: true, vencimento: true, status: true } }
    }
  });
  if (!e) return null;
  const linhas: LinhaItem[] = e.itens.map((i) => ({
    nota: `NF ${e.numero}`,
    item: `${i.codigoFornecedor} ${i.descricaoFornecedor}`,
    cfopFornecedor: i.cfop ?? "",
    vinculo: i.produto?.sku ?? "—",
    confianca: Number(i.confiancaVinculo ?? 0),
    finalidade: i.finalidade ?? "—",
    origemFinalidade: i.finalidadeOrigem ?? "—",
    cfopEntrada: i.cfopEntradaDerivado ?? "—",
    estoque: !i.movimentaEstoque
      ? "não movimenta"
      : e.status === "ESTOQUE_PROCESSADO"
        ? `+${Number(i.quantidade)} lançado`
        : `+${Number(i.quantidade)} quando lançar`
  }));
  return { entrada: e, linhas };
}

async function main() {
  const empresa = await prisma.empresa.findFirst({ orderBy: { criadoEm: "asc" } });
  if (!empresa) throw new Error("Seed sem empresa.");
  const fiscal = await prisma.configuracaoFiscal.findFirst({ where: { empresaId: empresa.id }, select: { ambiente: true } });
  const scope: TenantScope = { tenantId: empresa.tenantId, empresaId: empresa.id, ambiente: fiscal?.ambiente ?? "HOMOLOGACAO" };
  const base = { tenantId: scope.tenantId, empresaId: scope.empresaId };

  await limpar(base);
  if (process.argv.includes("--limpar")) {
    console.log("Dados da simulação removidos.");
    return;
  }

  const admin = await prisma.usuarioVinculo.findFirst({ where: { ...base, ativo: true }, select: { usuarioId: true } });
  if (!admin) throw new Error("Seed sem usuário.");
  const dest = empresa.cnpj.replace(/\D/g, "");
  const produtos = Object.fromEntries(
    (await prisma.produto.findMany({ where: { ...base, sku: { in: ["FLT-2201", "COR-3310", "BAT-7700"] } }, select: { id: true, sku: true } })).map((p) => [p.sku, p.id])
  );
  const saldo = async () =>
    Object.fromEntries(
      await Promise.all(
        Object.entries(produtos).map(async ([sku, id]) => [
          sku,
          Number((await prisma.estoqueSaldo.aggregate({ where: { ...base, produtoId: id }, _sum: { quantidade: true } }))._sum.quantidade ?? 0)
        ])
      )
    ) as Record<string, number>;
  const saldoInicial = await saldo();

  // Dono do SaaS libera o módulo; admin do cliente liga com teto de R$ 5.000 por nota.
  await prisma.tenant.update({ where: { id: base.tenantId }, data: { agenteOperadorHabilitado: true } });
  await ag.salvarConfigAgenteOperador(base, admin.usuarioId, { ativo: true, entradaNotas: true, somenteObservar: false, valorMaximoAuto: 5000, processarDesde: venc(-7) });

  const relatorio: string[] = [];
  const log = (s = "") => {
    relatorio.push(s);
    console.log(s);
  };
  const tabela = (linhas: LinhaItem[]) => {
    log("| Nota | Item (código e descrição do fornecedor) | CFOP do fornecedor | Vinculado a | Confiança | Finalidade (origem) | CFOP de entrada | Estoque |");
    log("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const l of linhas) {
      log(`| ${l.nota} | ${l.item} | ${l.cfopFornecedor} | ${l.vinculo} | ${l.confianca}% | ${l.finalidade} (${l.origemFinalidade}) | **${l.cfopEntrada}** | ${l.estoque} |`);
    }
  };
  const ciclo = async (titulo: string) => {
    const r = await ag.executarCicloEmpresa(base);
    log(`**Ciclo do agente (${titulo})**: ${r ? ag.resumoCiclo(r) : "não rodou"}.`);
    for (const n of r?.novas ?? []) log(`- ${n.tipo === "EXECUTADO" ? "✅" : n.tipo === "LANCARIA" ? "👀" : n.tipo === "ERRO" ? "⚠️" : "📝"} ${n.titulo}`);
    log();
    return r;
  };
  const motivosDe = async (chaveAcesso: string) => {
    const e = await prisma.entradaFiscal.findFirst({ where: { ...base, chaveAcesso }, select: { id: true } });
    const a = e ? await prisma.agenteOperadorAtividade.findFirst({ where: { ...base, entidadeId: e.id, tipo: "PENDENCIA" } }) : null;
    return ((a?.detalhes as { motivos?: string[] } | null)?.motivos ?? []).map((m) => `  - ${m}`);
  };

  // ── Dia 1 ────────────────────────────────────────────────────────────────────────
  log("## Dia 1 — primeira compra de um distribuidor novo (SP)");
  log();
  const n1001 = xmlNfe({
    emit: FORN_SP,
    dest,
    numero: 1001,
    itens: [
      { cod: "RE504836", desc: "FILTRO OLEO MOTOR JOHN DEERE RE504836", ncm: "84212300", cfop: "6102", qtd: 10, vun: 78.5, icms: ICMS_NORMAL },
      { cod: "MF3310", desc: "CORREIA DENTADA MASSEY FERGUSON", ncm: "40103100", cfop: "6102", qtd: 4, vun: 142, icms: ICMS_NORMAL },
      { cod: "HEL150AH", desc: "BATERIA HELIAR 150AH TRATOR", ncm: "85071000", cfop: "6403", qtd: 2, vun: 610, icms: ICMS_ST }
    ],
    dups: [{ venc: venc(28) }, { venc: venc(56) }]
  });
  await receberNaDistribuicao(base, n1001, FORN_SP, 1001);
  log(`Chega a NF 1001 (${FORN_SP.nome}, ${FORN_SP.uf}) com ${3} itens, R$ ${n1001.total.toFixed(2)}, 2 duplicatas.`);
  log();
  await ciclo("dia 1");
  const r1 = await retratoEntrada(base, n1001.chave);
  log("Como a nota ficou depois da importação (em conferência, nada lançado):");
  log();
  tabela(r1!.linhas);
  log();
  log("Motivos que o agente registrou na pendência:");
  for (const m of await motivosDe(n1001.chave)) log(m);
  log();

  // Uma pessoa confere na tela de entrada: vincula os 3 itens e confirma "revenda", depois lança.
  const itens1001 = await prisma.entradaFiscalItem.findMany({ where: { entradaFiscalId: r1!.entrada.id }, orderBy: { itemNumero: "asc" } });
  const skus = ["FLT-2201", "COR-3310", "BAT-7700"];
  await updateFiscalEntryItemLinks(
    scope,
    itens1001.map((it, idx) => ({ itemId: it.id, produtoId: produtos[skus[idx]], criarNovoSku: false, finalidade: "REVENDA" }))
  );
  await processFiscalEntry(scope, r1!.entrada.id);
  log("Uma pessoa abre a pendência, vincula os itens (filtro → FLT-2201, correia → COR-3310, bateria → BAT-7700), confirma **revenda** e lança. O lançamento ensina ao sistema o código de cada item neste fornecedor e a finalidade de cada produto.");
  log();
  await ciclo("fecha a pendência resolvida");

  // ── Dia 2 ────────────────────────────────────────────────────────────────────────
  log("## Dia 2 — chegam cinco notas");
  log();
  // Regra De/Para que a empresa cadastrou para a papelaria: tudo é uso e consumo.
  const fornBa = await prisma.fornecedor.create({ data: { ...base, razaoSocial: FORN_BA.nome, documento: FORN_BA.cnpj, uf: FORN_BA.uf } });
  await prisma.regraFinalidadeEntrada.create({
    data: { tenantId: base.tenantId, empresaId: base.empresaId, nome: "SIM Papelaria = uso e consumo", finalidade: "USO_CONSUMO", fornecedorId: fornBa.id, prioridade: 10 }
  });
  log(`(Antes, a empresa cadastrou em Regras de finalidade: "${FORN_BA.nome} → uso e consumo".)`);
  log();

  const n1002 = xmlNfe({
    emit: FORN_SP, dest, numero: 1002,
    itens: [
      { cod: "RE504836", desc: "FILTRO OLEO MOTOR JOHN DEERE RE504836", ncm: "84212300", cfop: "6102", qtd: 20, vun: 79.9, icms: ICMS_NORMAL },
      { cod: "HEL150AH", desc: "BATERIA HELIAR 150AH TRATOR", ncm: "85071000", cfop: "6403", qtd: 2, vun: 615, icms: ICMS_ST }
    ],
    dups: [{ venc: venc(30) }, { venc: venc(60) }]
  });
  const n2001 = xmlNfe({
    emit: FORN_BA, dest, numero: 2001,
    itens: [
      { cod: "A4-500", desc: "PAPEL SULFITE A4 75G RESMA 500FLS", ncm: "48025610", cfop: "5102", qtd: 10, vun: 29.9, icms: ICMS_SN },
      { cod: "TONER-85A", desc: "TONER COMPATIVEL 85A", ncm: "84439933", cfop: "5102", qtd: 2, vun: 89, icms: ICMS_SN }
    ],
    dups: [{ venc: venc(15) }]
  });
  const n1003 = xmlNfe({
    emit: FORN_SP, dest, numero: 1003,
    itens: [
      { cod: "RE504836", desc: "FILTRO OLEO MOTOR JOHN DEERE RE504836", ncm: "84212300", cfop: "6102", qtd: 5, vun: 79.9, icms: ICMS_NORMAL },
      { cod: "6205-2RS", desc: "ROLAMENTO 6205 2RS SKF", ncm: "84821010", cfop: "6102", qtd: 10, vun: 38, icms: ICMS_NORMAL }
    ],
    dups: [{ venc: venc(30) }]
  });
  const n1004 = xmlNfe({
    emit: FORN_SP, dest, numero: 1004,
    itens: [{ cod: "HEL150AH", desc: "BATERIA HELIAR 150AH TRATOR", ncm: "85071000", cfop: "6403", qtd: 12, vun: 615, icms: ICMS_ST }],
    dups: [{ venc: venc(30) }, { venc: venc(60) }, { venc: venc(90) }]
  });
  const n9001 = xmlNfe({
    emit: TRANSP, dest: "11222333000181", numero: 9001,
    itens: [{ cod: "X1", desc: "CARGA TRANSPORTADA", ncm: "84212300", cfop: "6102", qtd: 1, vun: 500, icms: ICMS_NORMAL }],
    dups: [{ venc: venc(30) }]
  });
  await receberNaDistribuicao(base, n1002, FORN_SP, 1002);
  await receberNaDistribuicao(base, n2001, FORN_BA, 2001);
  await receberNaDistribuicao(base, n1003, FORN_SP, 1003);
  await receberNaDistribuicao(base, n1004, FORN_SP, 1004);
  await receberNaDistribuicao(base, n9001, TRANSP, 9001);
  log(`- NF 1002 ${FORN_SP.nome}: recompra de filtro e bateria, R$ ${n1002.total.toFixed(2)}`);
  log(`- NF 2001 ${FORN_BA.nome} (BA): papel e toner para o escritório, R$ ${n2001.total.toFixed(2)}`);
  log(`- NF 1003 ${FORN_SP.nome}: filtro + um rolamento que a loja nunca comprou, R$ ${n1003.total.toFixed(2)}`);
  log(`- NF 1004 ${FORN_SP.nome}: 12 baterias, R$ ${n1004.total.toFixed(2)} (acima do teto de R$ 5.000)`);
  log(`- NF 9001 ${TRANSP.nome}: a JR só transporta; o destinatário é outro CNPJ`);
  log();
  const antesDia2 = await saldo();

  // Primeiro só observando: o agente diz o que faria, sem gravar nada.
  await ag.salvarConfigAgenteOperador(base, admin.usuarioId, { somenteObservar: true });
  await ciclo("dia 2, só observando");
  const observadas = await prisma.agenteOperadorAtividade.findMany({ where: { ...base, tipo: "OBSERVADO" }, orderBy: { criadoEm: "asc" } });
  log("| Nota | Decisão | Item | Vincularia a | Finalidade (origem) | CFOP de entrada |");
  log("| --- | --- | --- | --- | --- | --- |");
  for (const a of observadas) {
    const d = (a.detalhes ?? {}) as { decisao?: string; itens?: ag.ItemObservado[] };
    const decisao = d.decisao === "LANCARIA" ? "lançaria" : d.decisao === "PENDENCIA" ? "conferência" : "erro";
    if (!d.itens?.length) log(`| ${a.titulo} | ${decisao} | — | — | — | — |`);
    for (const i of d.itens ?? []) {
      log(`| ${a.titulo.replace(/^(Lançaria a|Deixaria a) /, "").replace(/ para conferência$/, "")} | ${decisao} | ${i.descricao} | ${i.produto ? `${i.produto} (${i.confianca}%)` : "produto novo"} | ${i.finalidade} (${i.finalidadeOrigem}) | **${i.cfopEntrada}** |`);
    }
  }
  const nadaGravado = (await prisma.entradaFiscal.count({ where: { ...base, chaveAcesso: { in: [n1002.chave, n2001.chave, n1003.chave, n1004.chave, n9001.chave] } } })) === 0;
  log();
  log(`Entradas criadas pela observação: ${nadaGravado ? "nenhuma" : "ALGUMA (erro!)"}; estoque igual: ${JSON.stringify(await saldo()) === JSON.stringify(antesDia2) ? "sim" : "NÃO"}.`);
  log();

  // Cliente confere e desliga o "só observar": o próximo ciclo lança de verdade.
  await ag.salvarConfigAgenteOperador(base, admin.usuarioId, { somenteObservar: false });
  await ciclo("dia 2");

  for (const [nota, rotulo] of [[n1002, "NF 1002 — lançada sozinha"], [n2001, "NF 2001 — lançada sozinha"], [n1003, "NF 1003 — pendência"], [n1004, "NF 1004 — pendência"]] as const) {
    const r = await retratoEntrada(base, nota.chave);
    if (!r) continue;
    log(`### ${rotulo} (situação: ${r.entrada.status})`);
    log();
    tabela(r.linhas);
    log();
    if (r.entrada.contasPagar.length) {
      log(`Contas a pagar geradas: ${r.entrada.contasPagar.map((c) => `R$ ${Number(c.valor).toFixed(2)} vence ${c.vencimento.toISOString().slice(0, 10)}`).join("; ")}.`);
      log();
    }
    const motivos = await motivosDe(nota.chave);
    if (motivos.length) {
      log("Motivos da pendência:");
      for (const m of motivos) log(m);
      log();
    }
  }
  const doc9001 = await prisma.distribuicaoNfeDocumento.findFirst({ where: { ...base, acbrDocumentoId: "SIM-9001" } });
  log(`### NF 9001 — não importada\n\nDocumento marcado como ERRO: "${doc9001?.ultimoErro}"\n`);

  // Uma pessoa abre o painel, confere a NF 1003 e clica em "Confirmar e lançar" (o rolamento vira
  // produto novo com o preço de venda que ela informou).
  const e1003 = await prisma.entradaFiscal.findFirst({ where: { ...base, chaveAcesso: n1003.chave }, select: { id: true } });
  const p1003 = e1003 ? await prisma.agenteOperadorAtividade.findFirst({ where: { ...base, entidadeId: e1003.id, tipo: "PENDENCIA", status: "ABERTA" } }) : null;
  if (p1003 && !process.argv.includes("--sem-confirmar")) {
    await ag.confirmarPendencia(base, admin.usuarioId, p1003.id, { "2": 59.9 });
    const r = (await retratoEntrada(base, n1003.chave))!;
    log("### NF 1003 — confirmada por uma pessoa no painel (\"Confirmar e lançar\", rolamento a R$ 59,90)");
    log();
    tabela(r.linhas);
    log();
    log(`Situação: ${r.entrada.status}; contas a pagar: ${r.entrada.contasPagar.length}.`);
    log();
  }

  const final = await saldo();
  log("### Estoque (Galpão LEM-1 · Estoque geral)");
  log();
  log("| Produto | Antes da simulação | Depois do dia 1 (lançado pela pessoa) | Depois do dia 2 (agente + NF 1003 confirmada) |");
  log("| --- | --- | --- | --- |");
  for (const sku of skus) log(`| ${sku} | ${saldoInicial[sku]} | ${antesDia2[sku]} | ${final[sku]} |`);
  log();

  writeFileSync(process.env.SIM_RELATORIO ?? "/tmp/simulacao-agente-operador.md", relatorio.join("\n") + "\n");
  if (!process.argv.includes("--manter")) await limpar(base);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
