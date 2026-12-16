/**
 * Teste do módulo de contratos (licitações).
 *
 * 1. Sem banco: calcularIndicadores — vigência prorrogada por aditivo, valor atualizado, faturado x
 *    empenhado, recebido, situação (vigente/vencendo/vencido/encerrado) e alertas.
 * 2. Com banco (DATABASE_URL + seed): cadastra um contrato na primeira empresa, registra aditivo e
 *    empenho, cria notas fictícias do mesmo CNPJ, confere sugestões, vínculo, faturado/recebido,
 *    isolamento entre empresas e limpa tudo no fim.
 *
 * Uso: npx tsx scripts/test-contratos.ts   (sem DATABASE_URL roda só a parte 1)
 */
import assert from "node:assert/strict";
import { calcularIndicadores, tipoDoArquivo } from "../src/domains/contratos/contratos-use-cases";
import { deveAvisar, marcoAtual, marcosDoContrato } from "../src/domains/contratos/contratos-avisos";

const d = (s: string) => new Date(`${s}T12:00:00.000Z`);

function testarCalculo() {
  const hoje = d("2026-12-10");
  const base = {
    ativo: true,
    valorGlobal: 100_000,
    vigenciaFim: d("2026-12-31"),
    avisoDiasAntes: 60,
    aditivos: [] as Array<{ valor: number; novaVigenciaFim: Date | null }>,
    empenhos: [{ valor: 50_000 }],
    notas: [
      { total: 30_000, recebido: 30_000 },
      { total: 25_000, recebido: 0 }
    ]
  };

  const r1 = calcularIndicadores(base, hoje);
  assert.equal(r1.status, "VENCENDO");
  assert.equal(r1.diasParaVencer, 21);
  assert.equal(r1.faturado, 55_000);
  assert.equal(r1.recebido, 30_000);
  assert.equal(r1.aReceber, 25_000);
  assert.equal(r1.saldoContrato, 45_000);
  assert.equal(r1.saldoEmpenho, -5_000);
  assert.equal(r1.percentualExecutado, 55);
  assert.ok(r1.alertas.some((a) => /acima do empenhado/.test(a)), "alerta de empenho estourado");
  assert.ok(r1.alertas.some((a) => /Vence em 21/.test(a)));

  // Aditivo de prazo e valor: prorroga e soma ao valor.
  const r2 = calcularIndicadores({ ...base, aditivos: [{ valor: 20_000, novaVigenciaFim: d("2027-12-31") }] }, hoje);
  assert.equal(r2.status, "VIGENTE");
  assert.equal(r2.vigenciaFimAtual, "2027-12-31");
  assert.equal(r2.valorAtualizado, 120_000);
  assert.equal(r2.saldoContrato, 65_000);

  // Supressão (negativa) e acréscimo acima de 25%.
  const r3 = calcularIndicadores({ ...base, aditivos: [{ valor: 30_000, novaVigenciaFim: null }, { valor: -2_000, novaVigenciaFim: null }] }, hoje);
  assert.equal(r3.valorAditivos, 28_000);
  assert.ok(r3.alertas.some((a) => /25%/.test(a)));

  // Vencido, encerrado, sem vigência e faturado acima do contrato.
  assert.equal(calcularIndicadores({ ...base, vigenciaFim: d("2026-12-01") }, hoje).status, "VENCIDO");
  assert.equal(calcularIndicadores({ ...base, ativo: false, vigenciaFim: d("2026-12-01") }, hoje).status, "ENCERRADO");
  assert.equal(calcularIndicadores({ ...base, ativo: false, vigenciaFim: d("2026-12-01") }, hoje).alertas.length, 1, "encerrado não alerta vencimento");
  assert.equal(calcularIndicadores({ ...base, vigenciaFim: null }, hoje).status, "SEM_VIGENCIA");
  const estourado = calcularIndicadores({ ...base, valorGlobal: 50_000, empenhos: [] }, hoje);
  assert.ok(estourado.alertas.some((a) => /acima do valor do contrato/.test(a)));
  const quase = calcularIndicadores({ ...base, valorGlobal: 60_000, empenhos: [] }, hoje);
  assert.ok(quase.alertas.some((a) => /executado/.test(a)), "≥ 90% executado avisa");
  console.log("OK cálculo: vigência, aditivos, empenho, faturado/recebido, situação e alertas");

  // Marcos de aviso: prazo do contrato, 30, 15, 7, no dia e vencido; cada um avisa uma vez.
  assert.deepEqual(marcosDoContrato(60), [60, 30, 15, 7, 0]);
  assert.deepEqual(marcosDoContrato(20), [20, 15, 7, 0]);
  assert.equal(marcoAtual(61, 60), null);
  assert.equal(marcoAtual(60, 60), 60);
  assert.equal(marcoAtual(45, 60), 60);
  assert.equal(marcoAtual(29, 60), 30);
  assert.equal(marcoAtual(0, 60), 0);
  assert.equal(marcoAtual(-3, 60), -1);
  assert.equal(deveAvisar(60, null), true);
  assert.equal(deveAvisar(60, 60), false, "mesmo marco não repete");
  assert.equal(deveAvisar(30, 60), true);
  assert.equal(deveAvisar(-1, 0), true);
  assert.equal(deveAvisar(null, null), false);

  assert.equal(tipoDoArquivo(Buffer.from("%PDF-1.7\n")), "application/pdf");
  assert.equal(tipoDoArquivo(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(tipoDoArquivo(Buffer.from("<html>")), null);
  console.log("OK avisos (marcos) e tipo de arquivo");
}

async function testarBanco() {
  const { prisma } = await import("../src/lib/db/prisma");
  const ct = await import("../src/domains/contratos/contratos-use-cases");
  const empresa = await prisma.empresa.findFirst({ orderBy: { criadoEm: "asc" }, select: { id: true, tenantId: true } });
  assert.ok(empresa, "seed: nenhuma empresa");
  const scope = { tenantId: empresa.tenantId, empresaId: empresa.id };
  const outro = { tenantId: "tenant-inexistente", empresaId: empresa.id };
  const numero = `TESTE-CT-${Date.now()}`;
  const cnpj = "11222333000181";
  const notas: string[] = [];
  let contratoId: string | null = null;
  try {
    const cliente = await prisma.cliente.findFirst({ where: scope, select: { id: true } });
    assert.ok(cliente, "seed: nenhum cliente");

    await assert.rejects(ct.salvarContrato(scope, { numero: "" }), /número do contrato/);
    await assert.rejects(ct.salvarContrato(scope, { numero, vigenciaInicio: "2026-12-01", vigenciaFim: "2026-01-01" }), /anterior ao início/);

    const criado = await ct.salvarContrato(scope, {
      numero,
      descricao: "Manutenção de TI",
      tipoObjeto: "SERVICO",
      contratante: "Prefeitura Teste",
      documento: "11.222.333/0001-81",
      modalidadeLicitacao: "PREGAO_ELETRONICO",
      numeroLicitacao: "PE 012/2026",
      valorGlobal: 100000,
      vigenciaInicio: "2026-01-01",
      vigenciaFim: "2026-12-31"
    });
    contratoId = criado.id;
    assert.equal(criado.documento, cnpj);
    await assert.rejects(ct.salvarContrato(scope, { numero }), /Já existe/);

    // Notas do mesmo CNPJ (uma cancelada não conta) + uma recebida.
    const mk = async (n: number, total: number, status: "AUTORIZADA" | "CANCELADA") => {
      const nota = await prisma.notaFiscal.create({
        data: { ...scope, modelo: "NFSE", numero: `${n}`, status, destinatarioDocumento: cnpj, destinatarioNome: "Prefeitura Teste", total, valorLiquido: total, valorServicos: total, emitidaEm: d("2026-06-10") }
      });
      notas.push(nota.id);
      return nota;
    };
    const n1 = await mk(990001, 30000, "AUTORIZADA");
    const n2 = await mk(990002, 25000, "AUTORIZADA");
    const n3 = await mk(990003, 9999, "CANCELADA");
    await prisma.contaReceber.create({ data: { ...scope, clienteId: cliente.id, descricao: "teste contrato", vencimento: d("2026-07-10"), valor: 30000, valorPago: 30000, status: "PAGO", notaFiscalId: n1.id } });

    let det = await ct.detalheContrato(scope, criado.id, d("2026-12-10"));
    assert.deepEqual(det.sugestoes.map((s) => s.id).sort(), [n1.id, n2.id].sort(), "sugere só as autorizadas do CNPJ");

    // Outra empresa não vê nem vincula.
    await assert.rejects(ct.detalheContrato(outro, criado.id), /não encontrado/);
    await assert.rejects(ct.vincularNotasContrato(outro, criado.id, [n1.id], true), /não encontrado/);

    const v = await ct.vincularNotasContrato(scope, criado.id, [n1.id, n2.id, n3.id], true);
    assert.equal(v.alteradas, 3);
    await ct.adicionarEmpenho(scope, criado.id, { numero: "2026NE1", data: "2026-02-01", valor: 50000 });
    await assert.rejects(ct.adicionarAditivo(scope, criado.id, { numero: "1º TA", tipo: "PRAZO", dataAssinatura: "2026-12-01" }), /nova data de fim/);
    const ta = await ct.adicionarAditivo(scope, criado.id, { numero: "1º TA", tipo: "PRAZO_VALOR", dataAssinatura: "2026-12-01", valor: 20000, novaVigenciaFim: "2027-12-31" });

    det = await ct.detalheContrato(scope, criado.id, d("2026-12-10"));
    assert.equal(det.faturado, 55000, "cancelada não entra no faturado");
    assert.equal(det.notas.length, 3, "a cancelada aparece na lista");
    assert.equal(det.recebido, 30000);
    assert.equal(det.valorAtualizado, 120000);
    assert.equal(det.saldoContrato, 65000);
    assert.equal(det.saldoEmpenho, -5000);
    assert.equal(det.vigenciaFimAtual, "2027-12-31");
    assert.equal(det.status, "VIGENTE");
    assert.equal(det.sugestoes.length, 0);

    const lista = await ct.listarContratos(scope, d("2026-12-10"));
    assert.ok(lista.some((c) => c.id === criado.id && c.faturado === 55000));
    assert.ok(!(await ct.listarContratos(outro)).some((c) => c.id === criado.id), "lista isolada por tenant");

    await ct.excluirItemContrato(scope, criado.id, "aditivo", ta.id);
    await assert.rejects(ct.excluirItemContrato(scope, criado.id, "aditivo", ta.id), /não encontrado/);
    det = await ct.detalheContrato(scope, criado.id, d("2026-12-10"));
    assert.equal(det.status, "VENCENDO");

    await ct.vincularNotasContrato(scope, criado.id, [n2.id], false);
    det = await ct.detalheContrato(scope, criado.id, d("2026-12-10"));
    assert.equal(det.faturado, 30000);
    assert.equal(det.sugestoes.length, 1);

    // Anexos: só PDF/imagem de verdade, sem duplicar, isolado por empresa.
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
    await assert.rejects(ct.anexarArquivo(scope, criado.id, { nome: "x.pdf", buffer: Buffer.from("<script>") }), /Envie um PDF/);
    const anexo = await ct.anexarArquivo(scope, criado.id, { nome: "contrato 012.pdf", buffer: pdf, tipoDocumento: "CONTRATO" });
    assert.equal(anexo.mimeType, "application/pdf");
    await assert.rejects(ct.anexarArquivo(scope, criado.id, { nome: "copia.pdf", buffer: pdf }), /já está anexado/);
    await assert.rejects(ct.baixarAnexo(outro, criado.id, anexo.id), /não encontrado/);
    assert.equal((await ct.baixarAnexo(scope, criado.id, anexo.id)).conteudo.length, pdf.length);
    assert.equal((await ct.detalheContrato(scope, criado.id)).anexos.length, 1);
    await ct.excluirItemContrato(scope, criado.id, "anexo", anexo.id);
    assert.equal((await ct.detalheContrato(scope, criado.id)).anexos.length, 0);

    // Avisos de vencimento: vence em 21 dias (marco 30), não repete, vencido avisa de novo,
    // prorrogação zera e o sino recebe a notificação.
    const av = await import("../src/domains/contratos/contratos-avisos");
    const conta = () => prisma.notificacao.count({ where: { ...scope, tipo: "CONTRATO_VENCIMENTO" } });
    const antes = await conta();
    let enviados = await av.avisarVencimentosEmpresa(scope, new Date("2026-12-10T15:00:00Z"));
    const meu = enviados.find((a) => a.contratoId === criado.id);
    assert.equal(meu?.marco, 30);
    assert.equal(meu?.dias, 21);
    enviados = await av.avisarVencimentosEmpresa(scope, new Date("2026-12-11T15:00:00Z"));
    assert.ok(!enviados.some((a) => a.contratoId === criado.id), "mesmo marco não repete");
    enviados = await av.avisarVencimentosEmpresa(scope, new Date("2027-01-02T15:00:00Z"));
    assert.equal(enviados.find((a) => a.contratoId === criado.id)?.marco, -1);
    await ct.adicionarAditivo(scope, criado.id, { numero: "2º TA", tipo: "PRAZO", dataAssinatura: "2026-12-20", novaVigenciaFim: "2027-12-31" });
    enviados = await av.avisarVencimentosEmpresa(scope, new Date("2027-01-02T15:00:00Z"));
    assert.ok(!enviados.some((a) => a.contratoId === criado.id), "prorrogado: sem aviso");
    assert.equal((await prisma.obraContrato.findFirst({ where: { id: criado.id } }))?.avisoVencimentoMarco, null);
    const usuariosFiscal = await prisma.usuarioVinculo.count({ where: { ...scope, ativo: true } });
    if (usuariosFiscal) assert.ok((await conta()) > antes, "notificação no sino");

    // Módulo não liberado para o cliente: o guard das rotas bloqueia.
    const { moduloLiberado } = await import("../src/lib/auth/tenant-features");
    const flagAntes = (await prisma.tenant.findUnique({ where: { id: scope.tenantId }, select: { contratosHabilitado: true } }))?.contratosHabilitado;
    await prisma.tenant.update({ where: { id: scope.tenantId }, data: { contratosHabilitado: false } });
    assert.equal(await moduloLiberado(scope, "contratosHabilitado"), false);
    await prisma.tenant.update({ where: { id: scope.tenantId }, data: { contratosHabilitado: flagAntes ?? false } });
    console.log("OK banco: cadastro, sugestão e vínculo de notas, aditivo, empenho, faturado/recebido, isolamento");
  } finally {
    if (notas.length) {
      await prisma.contaReceber.deleteMany({ where: { ...scope, notaFiscalId: { in: notas } } });
      await prisma.notaFiscal.deleteMany({ where: { ...scope, id: { in: notas } } });
    }
    if (contratoId) {
      await prisma.auditoria.deleteMany({ where: { ...scope, entidade: "ObraContrato", entidadeId: contratoId } });
      await prisma.notificacao.deleteMany({ where: { ...scope, tipo: "CONTRATO_VENCIMENTO", mensagem: { contains: numero } } });
      await prisma.obraContrato.deleteMany({ where: { ...scope, id: contratoId } });
    }
    await prisma.$disconnect();
  }
}

async function main() {
  testarCalculo();
  if (!process.env.DATABASE_URL) {
    console.log("(sem DATABASE_URL: parte com banco pulada)");
    return;
  }
  await testarBanco();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
