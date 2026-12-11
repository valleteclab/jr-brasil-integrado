/**
 * Teste das datas do fechamento para a contabilidade — SEM REDE, SEM BANCO.
 * Cobre exatamente o erro que apareceu na conferência de novembro/2026 da Valleteclab: pagamento
 * gravado como data pura aparecendo um dia antes quando convertido para Brasília.
 */
import { fmtDataPura, fmtInstante, intervaloDataPura, intervaloInstante, rotuloCompetencia } from "../src/lib/services/fechamento-contabil-datas";

let falhas = 0;
function conferir(titulo: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok  " : "FALHA"} ${titulo}`);
  if (!ok) console.log(`      esperado ${JSON.stringify(esperado)}\n      obtido   ${JSON.stringify(obtido)}`);
}

// Data pura: a retirada da Jessica, gravada 2026-11-03T00:00Z, é de 03/11 (não 02/11).
conferir("pagamento à meia-noite UTC mostra o próprio dia", fmtDataPura(new Date("2026-11-03T00:00:00Z")), "03/11/2026");
conferir("pagamento ao meio-dia UTC (lançamento da nota) mostra o próprio dia", fmtDataPura(new Date("2026-11-11T12:00:00Z")), "11/11/2026");

// Pagamento de 01/12 não pode cair em novembro; o de 30/11 tem de cair.
const nov = intervaloDataPura(2026, 11);
const dentro = (d: string, i: { gte: Date; lt: Date }) => new Date(d) >= i.gte && new Date(d) < i.lt;
conferir("pago em 01/12 (meia-noite UTC) fica fora de novembro", dentro("2026-12-01T00:00:00Z", nov), false);
conferir("pago em 30/11 (meia-noite UTC) fica dentro de novembro", dentro("2026-11-30T00:00:00Z", nov), true);
conferir("pago em 01/11 (meia-noite UTC) fica dentro de novembro", dentro("2026-11-01T00:00:00Z", nov), true);
conferir("dezembro vira o ano no fim do intervalo", intervaloDataPura(2026, 12).lt.toISOString(), "2027-01-01T00:00:00.000Z");

// Instante: a NF-e 15209, emitida 31/10 22:09 em Brasília (01/11 01:09 UTC), é de outubro.
const emissao15209 = "2026-11-01T01:09:22Z";
conferir("nota emitida 22h de 31/10 em Brasília é de outubro", dentro(emissao15209, intervaloInstante(2026, 10)), true);
conferir("...e não de novembro", dentro(emissao15209, intervaloInstante(2026, 11)), false);
conferir("emissão exibida no dia de Brasília", fmtInstante(new Date(emissao15209)), "31/10/2026");

conferir("data vazia não quebra", fmtDataPura(null), "");
conferir("competência por extenso", rotuloCompetencia(2026, 11), "novembro/2026");

console.log(falhas === 0 ? "\nTodos os casos passaram." : `\n${falhas} caso(s) com falha.`);
process.exit(falhas === 0 ? 0 : 1);
