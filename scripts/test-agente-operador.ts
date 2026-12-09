/**
 * Teste do agente operador (rotina "Entrada de notas").
 *
 * 1. Regras puras (`avaliarEntradaParaLancamento`): o que pode ser lançado sozinho e o que vira pendência.
 * 2. Com banco (DATABASE_URL + seed): monta três NF-e recebidas na distribuição para a empresa do
 *    seed e roda o ciclo como o cron rodaria:
 *      - nota de fornecedor conhecido, item já vinculado e duplicata do XML → LANÇADA (estoque + contas a pagar);
 *      - nota com item desconhecido → PENDÊNCIA com motivo;
 *      - nota destinada a outro CNPJ → ERRO (não vira entrada).
 *    Antes confere o gate do módulo (liberado por cliente no /admin). Depois confere: segundo ciclo não duplica nada, "Desfazer" estorna, pendência fecha sozinha
 *    quando a pessoa resolve a nota pela tela. Cria e remove os próprios dados.
 *
 * Uso: npx tsx scripts/test-agente-operador.ts   (sem DATABASE_URL roda só a parte 1)
 */
import assert from "node:assert/strict";
import { avaliarEntradaParaLancamento, type EntradaParaAvaliar } from "../src/domains/agente-operador/entrada-notas-regras";

function itemBase(over: Partial<EntradaParaAvaliar["itens"][number]> = {}): EntradaParaAvaliar["itens"][number] {
  return {
    itemNumero: 1,
    descricaoFornecedor: "PARAFUSO SEXTAVADO 1/4",
    cfop: "5102",
    ncm: "73181500",
    quantidade: 10,
    produtoId: "p1",
    confiancaVinculo: 98,
    revisarVinculo: false,
    finalidade: "REVENDA",
    finalidadeOrigem: "PRODUTO_FISCAL",
    movimentaEstoque: true,
    ...over
  };
}

function entradaBase(over: Partial<EntradaParaAvaliar> = {}): EntradaParaAvaliar {
  return {
    status: "AGUARDANDO_CONFERENCIA",
    totalNota: 100,
    itens: [itemBase()],
    parcelas: [{ valor: 100, vencimento: new Date("2027-01-10") }],
    ...over
  };
}

function regras() {
  assert.deepEqual(avaliarEntradaParaLancamento(entradaBase()), { pode: true });

  const casos: Array<[string, EntradaParaAvaliar, { valorMaximo?: number } | undefined, RegExp]> = [
    ["sem vínculo", entradaBase({ itens: [itemBase({ produtoId: null, confiancaVinculo: 0 })] }), undefined, /sem produto vinculado/],
    ["vínculo por SKU a revisar", entradaBase({ itens: [itemBase({ revisarVinculo: true, confiancaVinculo: 70 })] }), undefined, /precisa de revisão/],
    ["finalidade heurística", entradaBase({ itens: [itemBase({ finalidadeOrigem: "HEURISTICA" })] }), undefined, /sugerida/],
    ["finalidade por IA", entradaBase({ itens: [itemBase({ finalidadeOrigem: "IA" })] }), undefined, /sugerida/],
    ["imobilizado", entradaBase({ itens: [itemBase({ finalidade: "IMOBILIZADO" })] }), undefined, /exige conferência manual/],
    ["devolução por CFOP", entradaBase({ itens: [itemBase({ cfop: "5202" })] }), undefined, /devolução/],
    ["sem duplicatas", entradaBase({ parcelas: [] }), undefined, /sem duplicatas/],
    ["parcelas não fecham", entradaBase({ parcelas: [{ valor: 90, vencimento: new Date() }] }), undefined, /não fecham/],
    ["acima do teto", entradaBase(), { valorMaximo: 50 }, /acima do teto/],
    ["já processada", entradaBase({ status: "ESTOQUE_PROCESSADO" }), undefined, /só lança notas aguardando/],
    ["sem NCM", entradaBase({ itens: [itemBase({ ncm: null })] }), undefined, /sem NCM/]
  ];
  for (const [nome, entrada, opts, esperado] of casos) {
    const r = avaliarEntradaParaLancamento(entrada, opts);
    assert.equal(r.pode, false, `${nome}: deveria virar pendência`);
    assert.ok(!r.pode && r.motivos.some((m) => esperado.test(m)), `${nome}: motivo esperado ${esperado}, veio ${JSON.stringify(r)}`);
  }

  // Uso e consumo com finalidade confirmada não precisa de produto (não movimenta estoque).
  assert.deepEqual(
    avaliarEntradaParaLancamento(
      entradaBase({ itens: [itemBase({ finalidade: "USO_CONSUMO", finalidadeOrigem: "DEPARA", movimentaEstoque: false, produtoId: null, confiancaVinculo: 0, revisarVinculo: true })] })
    ),
    { pode: true }
  );
  console.log(`OK regras: ${casos.length + 2} casos`);
}

function xmlNfe(args: { chave: string; numero: string; emitCnpj: string; destCnpj: string; itens: Array<{ cod: string; desc: string; ncm: string; qtd: number; vun: number }>; venc: string }) {
  const total = args.itens.reduce((t, i) => t + i.qtd * i.vun, 0);
  const det = args.itens
    .map(
      (i, n) => `<det nItem="${n + 1}"><prod><cProd>${i.cod}</cProd><cEAN>SEM GTIN</cEAN><xProd>${i.desc}</xProd><NCM>${i.ncm}</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>${i.qtd}</qCom><vUnCom>${i.vun.toFixed(2)}</vUnCom><vProd>${(i.qtd * i.vun).toFixed(2)}</vProd></prod><imposto><ICMS><ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102></ICMS></imposto></det>`
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${args.chave}" versao="4.00"><ide><natOp>VENDA</natOp><mod>55</mod><serie>1</serie><nNF>${args.numero}</nNF><dhEmi>2026-12-08T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide><emit><CNPJ>${args.emitCnpj}</CNPJ><xNome>FORNECEDOR TESTE AGENTE LTDA</xNome><enderEmit><UF>BA</UF></enderEmit></emit><dest><CNPJ>${args.destCnpj}</CNPJ><xNome>EMPRESA</xNome></dest>${det}<total><ICMSTot><vProd>${total.toFixed(2)}</vProd><vNF>${total.toFixed(2)}</vNF></ICMSTot></total><cobr><dup><nDup>001</nDup><dVenc>${args.venc}</dVenc><vDup>${total.toFixed(2)}</vDup></dup></cobr></infNFe></NFe></nfeProc>`;
}

async function comBanco() {
  const { prisma } = await import("../src/lib/db/prisma");
  const ag = await import("../src/domains/agente-operador/agente-operador-use-cases");
  const { deleteFiscalEntry } = await import("../src/domains/products/application/fiscal-entry-use-cases");

  const empresa = await prisma.empresa.findFirst({ orderBy: { criadoEm: "asc" }, select: { id: true, tenantId: true, cnpj: true } });
  assert.ok(empresa, "seed sem empresa");
  const scope = { tenantId: empresa.tenantId, empresaId: empresa.id };
  const destCnpj = empresa.cnpj.replace(/\D/g, "");
  const sufixo = Date.now().toString().slice(-8);
  const emitCnpj = `99${sufixo}0001`.padEnd(14, "0").slice(0, 14);
  const chave = (n: number) => `29261299${sufixo}${String(n).padStart(4, "0")}`.padEnd(44, "7").slice(0, 44);
  const admin = await prisma.usuarioVinculo.findFirst({ where: { tenantId: scope.tenantId, empresaId: scope.empresaId, ativo: true }, select: { usuarioId: true } });
  assert.ok(admin, "seed sem usuário vinculado");

  const criados: { docs: string[]; entradas: string[]; produtosNovos: string[] } = { docs: [], entradas: [], produtosNovos: [] };
  const outroEscopo = (s: { tenantId: string; empresaId: string }) => ({ ...s, tenantId: "tenant-inexistente" });
  const categoria = await prisma.produtoCategoria.findFirst({ where: { tenantId: scope.tenantId, empresaId: scope.empresaId }, select: { id: true } });
  assert.ok(categoria, "seed sem categoria");
  const fornecedor = await prisma.fornecedor.create({
    data: { ...scope, razaoSocial: "FORNECEDOR TESTE AGENTE LTDA", documento: emitCnpj, uf: "BA" }
  });
  const produto = await prisma.produto.create({
    data: { ...scope, sku: `AGT-${sufixo}`, nome: "PARAFUSO SEXTAVADO TESTE AGENTE", categoriaId: categoria.id, ncm: "73181500" }
  });
  await prisma.produtoFiscal.create({ data: { ...scope, produtoId: produto.id, ncm: "73181500", finalidadePadrao: "REVENDA" } });
  await prisma.produtoFornecedor.create({ data: { ...scope, produtoId: produto.id, fornecedorId: fornecedor.id, codigoFornecedor: `F-${sufixo}` } });
  const cfgAntes = await prisma.agenteOperadorConfig.findUnique({ where: { empresaId: scope.empresaId } });
  const margemAntes = (await prisma.empresa.findUnique({ where: { id: scope.empresaId }, select: { margemPadraoVistaPct: true } }))?.margemPadraoVistaPct ?? null;
  const flagAntes = (await prisma.tenant.findUnique({ where: { id: scope.tenantId }, select: { agenteOperadorHabilitado: true } }))?.agenteOperadorHabilitado ?? false;

  try {
    const docs = [
      { n: 1, itens: [{ cod: `F-${sufixo}`, desc: "PARAFUSO SEXTAVADO TESTE AGENTE", ncm: "73181500", qtd: 10, vun: 2.5 }], dest: destCnpj },
      { n: 2, itens: [{ cod: `NOVO-${sufixo}`, desc: "ITEM NUNCA VISTO", ncm: "84713012", qtd: 1, vun: 900 }], dest: destCnpj },
      { n: 3, itens: [{ cod: `F-${sufixo}`, desc: "PARAFUSO SEXTAVADO TESTE AGENTE", ncm: "73181500", qtd: 1, vun: 5 }], dest: "11222333000181" }
    ];
    for (const d of docs) {
      const doc = await prisma.distribuicaoNfeDocumento.create({
        data: {
          ...scope,
          acbrDocumentoId: `agt-${sufixo}-${d.n}`,
          ambiente: "PRODUCAO",
          chaveAcesso: chave(d.n),
          resumo: false,
          dataEmissao: new Date(),
          emitenteNome: "FORNECEDOR TESTE AGENTE LTDA",
          status: "LISTADO",
          payload: { xml: xmlNfe({ chave: chave(d.n), numero: `${sufixo.slice(-4)}${d.n}`, emitCnpj, destCnpj: d.dest, itens: d.itens, venc: "2027-01-15" }) }
        }
      });
      criados.docs.push(doc.id);
    }

    // Módulo NÃO liberado pelo dono do SaaS: nem com o agente ligado ele roda (nem pelo cron).
    await prisma.tenant.update({ where: { id: scope.tenantId }, data: { agenteOperadorHabilitado: false } });
    await ag.salvarConfigAgenteOperador(scope, admin.usuarioId, { ativo: true });
    assert.equal(await ag.executarCicloEmpresa(scope), null, "módulo bloqueado não roda");
    const cronBloqueado = await ag.runAgenteOperadorCron();
    assert.ok(!cronBloqueado.resultados.some((r) => r.empresaId === scope.empresaId), "cron ignora cliente sem o módulo");
    await assert.rejects(() => ag.assertAgenteOperadorLiberado(scope), /não está liberado/);
    await prisma.tenant.update({ where: { id: scope.tenantId }, data: { agenteOperadorHabilitado: true } });
    await ag.assertAgenteOperadorLiberado(scope);

    // Módulo liberado, agente desligado pelo cliente: ciclo não faz nada.
    await ag.salvarConfigAgenteOperador(scope, admin.usuarioId, { ativo: false });
    assert.equal(await ag.executarCicloEmpresa(scope), null);

    const saldoAntes = await prisma.estoqueSaldo.aggregate({ where: { ...scope, produtoId: produto.id }, _sum: { quantidade: true } });

    // Modo "só observar" (opcional, desligado por padrão): analisa como o lançamento faria e NÃO grava nada.
    if (!cfgAntes) assert.equal((await ag.obterConfigAgenteOperador(scope)).somenteObservar, false, "observar é opcional");
    await ag.salvarConfigAgenteOperador(scope, admin.usuarioId, { ativo: true, entradaNotas: true, somenteObservar: true, valorMaximoAuto: 500, processarDesde: "2026-12-01", whatsappTelefone: null });
    const xmlsAntes = await prisma.xmlImportacao.count({ where: scope });
    const o1 = await ag.executarCicloEmpresa(scope);
    assert.ok(o1?.observacao);
    assert.deepEqual([o1.lancadas, o1.pendencias, o1.erros], [1, 1, 1], `observação: ${JSON.stringify(o1)}`);
    assert.equal(await prisma.entradaFiscal.count({ where: { ...scope, chaveAcesso: { in: [chave(1), chave(2), chave(3)] } } }), 0, "observar não cria entrada");
    assert.equal(await prisma.xmlImportacao.count({ where: scope }), xmlsAntes, "observar não guarda XML importado");
    const docsObservados = await prisma.distribuicaoNfeDocumento.findMany({ where: { id: { in: criados.docs } } });
    assert.ok(docsObservados.every((d) => d.status === "LISTADO" && !d.entradaFiscalId), "documentos continuam em Notas recebidas");
    const saldoObservado = await prisma.estoqueSaldo.aggregate({ where: { ...scope, produtoId: produto.id }, _sum: { quantidade: true } });
    assert.equal(Number(saldoObservado._sum.quantidade ?? 0), Number(saldoAntes._sum.quantidade ?? 0), "observar não mexe no estoque");
    const observadas = (await ag.listarAtividadesAgenteOperador(scope, { tipo: "OBSERVADO", limite: 200 })).itens.filter((a) => criados.docs.includes(a.entidadeId ?? ""));
    assert.equal(observadas.length, 3);
    const lancaria = observadas.find((a) => a.decisao === "LANCARIA");
    assert.ok(lancaria && lancaria.itens.length === 1, JSON.stringify(observadas));
    assert.match(lancaria.itens[0].produto ?? "", new RegExp(`AGT-${sufixo}`));
    assert.equal(lancaria.itens[0].finalidade, "REVENDA");
    assert.equal(lancaria.itens[0].finalidadeOrigem, "PRODUTO_FISCAL");
    assert.match(lancaria.itens[0].cfopEntrada ?? "", /^[12]102$/);
    const conferiria = observadas.find((a) => a.decisao === "PENDENCIA");
    assert.ok(conferiria?.motivos.some((m) => /sem produto vinculado/.test(m)), JSON.stringify(conferiria));
    assert.ok(observadas.some((a) => a.decisao === "ERRO" && /não é destinada/.test(a.mensagem)));
    const o2 = await ag.executarCicloEmpresa(scope);
    assert.deepEqual([o2?.importadas, o2?.novas.length], [0, 0], "não observa de novo a mesma nota");

    // Desligar o "só observar": as mesmas notas agora são lançadas de verdade.
    await ag.salvarConfigAgenteOperador(scope, admin.usuarioId, { somenteObservar: false });

    const r1 = await ag.executarCicloEmpresa(scope);
    assert.ok(r1);
    assert.equal(r1.lancadas, 1, `lançadas: ${JSON.stringify(r1)}`);
    assert.equal(r1.pendencias, 1, `pendências: ${JSON.stringify(r1)}`);
    assert.equal(r1.erros, 1, `erros: ${JSON.stringify(r1)}`);

    const docsDepois = await prisma.distribuicaoNfeDocumento.findMany({ where: { id: { in: criados.docs } }, orderBy: { acbrDocumentoId: "asc" } });
    criados.entradas.push(...docsDepois.map((d) => d.entradaFiscalId).filter((id): id is string => Boolean(id)));
    assert.equal(docsDepois[2].status, "ERRO");
    assert.match(docsDepois[2].ultimoErro ?? "", /não é destinada/);
    assert.equal(docsDepois[2].entradaFiscalId, null);

    const entradaLancada = await prisma.entradaFiscal.findFirst({ where: { id: docsDepois[0].entradaFiscalId ?? "" }, include: { contasPagar: true } });
    assert.equal(entradaLancada?.status, "ESTOQUE_PROCESSADO");
    assert.equal(entradaLancada?.contasPagar.length, 1, "uma conta a pagar pela duplicata");
    const saldoDepois = await prisma.estoqueSaldo.aggregate({ where: { ...scope, produtoId: produto.id }, _sum: { quantidade: true } });
    assert.equal(Number(saldoDepois._sum.quantidade ?? 0) - Number(saldoAntes._sum.quantidade ?? 0), 10, "estoque +10");

    // Data de entrada = emissão (padrão EMISSAO): a nota fica no SPED do mês em que foi emitida.
    const datas = await prisma.entradaFiscal.findFirst({ where: { id: entradaLancada?.id ?? "" }, select: { recebidaEm: true, emitidaEm: true } });
    assert.ok(datas?.emitidaEm && datas.recebidaEm?.getTime() === datas.emitidaEm.getTime(), "recebidaEm = emitidaEm");
    const entradaPendente = await prisma.entradaFiscal.findFirst({ where: { id: docsDepois[1].entradaFiscalId ?? "" } });
    assert.equal(entradaPendente?.status, "AGUARDANDO_CONFERENCIA");

    const lista = await ag.listarAtividadesAgenteOperador(scope, { limite: 200 });
    const minhas = lista.itens.filter((a) => a.tipo !== "OBSERVADO" && (criados.entradas.includes(a.entidadeId ?? "") || criados.docs.includes(a.entidadeId ?? "")));
    assert.equal(minhas.length, 3);
    const executado = minhas.find((a) => a.tipo === "EXECUTADO");
    const pendencia = minhas.find((a) => a.tipo === "PENDENCIA");
    assert.ok(executado && pendencia);
    assert.ok(pendencia.motivos.some((m) => /sem produto vinculado/.test(m)) && pendencia.motivos.some((m) => /acima do teto/.test(m)), JSON.stringify(pendencia.motivos));
    const auditoria = await prisma.auditoria.count({ where: { ...scope, entidadeId: executado.entidadeId ?? "", acao: "AGENTE_OPERADOR_LANCOU" } });
    assert.equal(auditoria, 1);

    // Segundo ciclo: nada novo, nada duplicado.
    const r2 = await ag.executarCicloEmpresa(scope);
    assert.deepEqual([r2?.lancadas, r2?.pendencias, r2?.erros, r2?.novas.length], [0, 0, 0, 0]);
    const contasDepois = await prisma.contaPagar.count({ where: { ...scope, entradaFiscalId: entradaLancada?.id } });
    assert.equal(contasDepois, 1);

    // Desfazer: estorna a entrada e devolve o estoque.
    await ag.desfazerAtividade(scope, admin.usuarioId, executado.id);
    const estornada = await prisma.entradaFiscal.findFirst({ where: { id: entradaLancada?.id } });
    assert.equal(estornada?.status, "ESTORNADA");
    const saldoEstorno = await prisma.estoqueSaldo.aggregate({ where: { ...scope, produtoId: produto.id }, _sum: { quantidade: true } });
    assert.equal(Number(saldoEstorno._sum.quantidade ?? 0), Number(saldoAntes._sum.quantidade ?? 0), "estoque voltou");
    await assert.rejects(() => ag.desfazerAtividade(scope, admin.usuarioId, executado.id), /não encontrado/);

    // Pendência fecha sozinha quando a pessoa resolve a nota pela tela (aqui: exclui a entrada).
    await deleteFiscalEntry({ ...scope, ambiente: "HOMOLOGACAO" }, entradaPendente!.id).catch(async () => {
      await prisma.entradaFiscal.update({ where: { id: entradaPendente!.id }, data: { status: "ESTORNADA" } });
    });
    const r3 = await ag.executarCicloEmpresa(scope);
    assert.equal(r3?.pendenciasFechadas, 1);
    // A exclusão devolve o documento para "Notas recebidas": o agente não reimporta o que já tratou.
    assert.equal(r3?.importadas, 0, "não reimporta nota que a pessoa excluiu");
    assert.equal(await prisma.entradaFiscal.count({ where: { ...scope, chaveAcesso: chave(2) } }), 0);
    const fechada = await prisma.agenteOperadorAtividade.findUnique({ where: { id: pendencia.id } });
    assert.equal(fechada?.status, "RESOLVIDA");

    // Escopo: outra empresa não enxerga nem age sobre as atividades desta.
    const outro = { tenantId: "tenant-inexistente", empresaId: scope.empresaId };
    await assert.rejects(() => ag.encerrarPendencia(outro, admin.usuarioId, pendencia.id, "DESCARTADA"), /não encontrada/);
    // "Confirmar e lançar": pendência fechada não pode ser confirmada; uma nova pendência, sim.
    await assert.rejects(() => ag.confirmarPendencia(scope, admin.usuarioId, pendencia.id), /já foi encerrada/);
    const doc4 = await prisma.distribuicaoNfeDocumento.create({
      data: {
        ...scope,
        acbrDocumentoId: `agt-${sufixo}-4`,
        ambiente: "PRODUCAO",
        chaveAcesso: chave(4),
        resumo: false,
        dataEmissao: new Date(),
        emitenteNome: "FORNECEDOR TESTE AGENTE LTDA",
        status: "LISTADO",
        payload: { xml: xmlNfe({ chave: chave(4), numero: `${sufixo.slice(-4)}4`, emitCnpj, destCnpj, itens: [{ cod: `NOVO4-${sufixo}`, desc: "ARRUELA LISA TESTE AGENTE", ncm: "73182200", qtd: 4, vun: 3 }], venc: "2027-01-15" }) }
      }
    });
    criados.docs.push(doc4.id);
    // Segunda nota do mesmo fornecedor com o mesmo item novo (como os 16 monitores da Valleteclab).
    const doc5 = await prisma.distribuicaoNfeDocumento.create({
      data: {
        ...scope,
        acbrDocumentoId: `agt-${sufixo}-5`,
        ambiente: "PRODUCAO",
        chaveAcesso: chave(5),
        resumo: false,
        dataEmissao: new Date(),
        emitenteNome: "FORNECEDOR TESTE AGENTE LTDA",
        status: "LISTADO",
        payload: { xml: xmlNfe({ chave: chave(5), numero: `${sufixo.slice(-4)}5`, emitCnpj, destCnpj, itens: [{ cod: `NOVO4-${sufixo}`, desc: "ARRUELA LISA TESTE AGENTE", ncm: "73182200", qtd: 6, vun: 3 }], venc: "2027-01-20" }) }
      }
    });
    criados.docs.push(doc5.id);
    const r4 = await ag.executarCicloEmpresa(scope);
    assert.equal(r4?.pendencias, 2, JSON.stringify(r4));
    const entrada5 = await prisma.entradaFiscal.findFirst({ where: { ...scope, chaveAcesso: chave(5) } });
    criados.entradas.push(entrada5!.id);
    const entrada4 = await prisma.entradaFiscal.findFirst({ where: { ...scope, chaveAcesso: chave(4) } });
    criados.entradas.push(entrada4!.id);
    const pend4 = await prisma.agenteOperadorAtividade.findFirst({ where: { ...scope, entidadeId: entrada4!.id, tipo: "PENDENCIA" } });
    const dto4 = (await ag.listarAtividadesAgenteOperador(scope, { tipo: "PENDENCIA", status: "ABERTA" })).itens.find((a) => a.id === pend4!.id);
    assert.equal(dto4?.itens.length, 1, "pendência mostra o que será lançado em cada item");
    assert.match(dto4!.itens[0].cfopEntrada ?? "", /^[12]102$/);
    await assert.rejects(() => ag.confirmarPendencia(outroEscopo(scope), admin.usuarioId, pend4!.id), /não encontrada/);
    assert.equal(dto4!.itens[0].precisaPreco, true, "item novo pede preço de venda");
    await prisma.empresa.update({ where: { id: scope.empresaId }, data: { margemPadraoVistaPct: null } });
    await assert.rejects(() => ag.confirmarPendencia(scope, admin.usuarioId, pend4!.id), /Informe o preço de venda/);
    const confirmacao = await ag.confirmarPendencia(scope, admin.usuarioId, pend4!.id, { "1": 9.9 });
    assert.equal(confirmacao.outrasLancadas, 1, "a outra nota do mesmo fornecedor foi lançada com o que o agente aprendeu");
    const lancada5 = await prisma.entradaFiscal.findFirst({ where: { id: entrada5!.id }, include: { itens: true } });
    assert.equal(lancada5?.status, "ESTOQUE_PROCESSADO");
    const pend5 = await prisma.agenteOperadorAtividade.findFirst({ where: { ...scope, entidadeId: entrada5!.id } });
    assert.equal(pend5?.tipo, "EXECUTADO");
    const lancada4 = await prisma.entradaFiscal.findFirst({ where: { id: entrada4!.id }, include: { itens: true, contasPagar: true } });
    assert.equal(lancada4?.status, "ESTOQUE_PROCESSADO");
    assert.ok(lancada4?.itens[0].produtoId, "item novo virou produto");
    assert.equal(lancada4?.itens[0].finalidadeOrigem, "MANUAL", "finalidade confirmada pela pessoa");
    assert.equal(Number(lancada4?.itens[0].precoVendaDefinido), 9.9);
    assert.equal(lancada4?.contasPagar.length, 1);
    const atividade4 = await prisma.agenteOperadorAtividade.findUnique({ where: { id: pend4!.id } });
    assert.equal(atividade4?.tipo, "EXECUTADO");
    assert.equal(atividade4?.resolvidoPorId, admin.usuarioId);
    await assert.rejects(() => ag.confirmarPendencia(scope, admin.usuarioId, pend4!.id), /não encontrada/);
    await ag.desfazerAtividade(scope, admin.usuarioId, pend4!.id);
    assert.equal((await prisma.entradaFiscal.findFirst({ where: { id: entrada4!.id } }))?.status, "ESTORNADA");
    criados.produtosNovos.push(lancada4!.itens[0].produtoId!);
    assert.equal(lancada5?.itens[0].produtoId, lancada4!.itens[0].produtoId, "mesma mercadoria, mesmo produto");
    await ag.desfazerAtividade(scope, admin.usuarioId, pend5!.id);

    console.log("OK ciclo: módulo por cliente, só observar (nada gravado), confirmar e lançar (e as do mesmo fornecedor), lança, pendência, erro, idempotente, desfazer, fecha pendência, escopo");
  } finally {
    const entradas = Array.from(new Set(criados.entradas));
    await prisma.agenteOperadorAtividade.deleteMany({ where: { empresaId: scope.empresaId, OR: [{ entidadeId: { in: [...entradas, ...criados.docs] } }] } });
    await prisma.distribuicaoNfeDocumento.deleteMany({ where: { id: { in: criados.docs } } });
    const contas = await prisma.contaPagar.findMany({ where: { entradaFiscalId: { in: entradas } }, select: { id: true } });
    await prisma.contaPagar.deleteMany({ where: { id: { in: contas.map((c) => c.id) } } });
    await prisma.estoqueMovimento.deleteMany({ where: { produtoId: { in: [produto.id, ...criados.produtosNovos] } } });
    await prisma.estoqueSaldo.deleteMany({ where: { produtoId: { in: [produto.id, ...criados.produtosNovos] } } });
    const xmls = await prisma.entradaFiscal.findMany({ where: { id: { in: entradas } }, select: { xmlImportacaoId: true } });
    const itens = await prisma.entradaFiscalItem.findMany({ where: { entradaFiscalId: { in: entradas } }, select: { id: true } });
    await prisma.entradaFiscalItemImposto.deleteMany({ where: { entradaFiscalItemId: { in: itens.map((i) => i.id) } } });
    await prisma.entradaFiscalItem.deleteMany({ where: { entradaFiscalId: { in: entradas } } });
    await prisma.entradaFiscalParcela.deleteMany({ where: { entradaFiscalId: { in: entradas } } });
    await prisma.entradaFiscal.deleteMany({ where: { id: { in: entradas } } });
    await prisma.xmlImportacao.deleteMany({ where: { id: { in: xmls.map((x) => x.xmlImportacaoId).filter((id): id is string => Boolean(id)) } } }).catch(() => undefined);
    await prisma.produtoFornecedor.deleteMany({ where: { fornecedorId: fornecedor.id } });
    await prisma.produtoFiscal.deleteMany({ where: { produtoId: produto.id } });
    await prisma.produto.delete({ where: { id: produto.id } }).catch(() => undefined);
    for (const id of criados.produtosNovos) {
      await prisma.produtoFornecedor.deleteMany({ where: { produtoId: id } });
      await prisma.produtoFiscal.deleteMany({ where: { produtoId: id } });
      await prisma.produto.delete({ where: { id } }).catch((e) => console.warn("produto novo não removido:", String(e).slice(0, 200)));
    }
    await prisma.fornecedor.delete({ where: { id: fornecedor.id } }).catch(() => undefined);
    if (cfgAntes) {
      await prisma.agenteOperadorConfig.update({
        where: { empresaId: scope.empresaId },
        data: { ativo: cfgAntes.ativo, entradaNotas: cfgAntes.entradaNotas, somenteObservar: cfgAntes.somenteObservar, valorMaximoAuto: cfgAntes.valorMaximoAuto, processarDesde: cfgAntes.processarDesde, whatsappTelefone: cfgAntes.whatsappTelefone }
      });
    } else {
      await prisma.agenteOperadorConfig.deleteMany({ where: { empresaId: scope.empresaId } });
    }
    await prisma.tenant.update({ where: { id: scope.tenantId }, data: { agenteOperadorHabilitado: flagAntes } });
    await prisma.empresa.update({ where: { id: scope.empresaId }, data: { margemPadraoVistaPct: margemAntes } });
    await prisma.$disconnect();
  }
}

async function main() {
  regras();
  if (!process.env.DATABASE_URL) {
    console.log("(sem DATABASE_URL: parte com banco pulada)");
    return;
  }
  await comBanco();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
