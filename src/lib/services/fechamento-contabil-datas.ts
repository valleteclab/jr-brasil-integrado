/**
 * Datas do fechamento para a contabilidade.
 *
 * Há dois tipos de data no financeiro, e tratá-los igual desloca lançamentos de dia (e de mês):
 *
 *  - DATA PURA (pagoEm, vencimento): é um dia do calendário, gravado como meia-noite UTC (ou
 *    meio-dia UTC, quando vem do lançamento da nota). Convertida para o fuso de Brasília ela recua
 *    para o dia anterior — um pagamento de 01/12 "vira" 30/11 e cai no mês errado. Por isso o
 *    filtro e a exibição usam o dia UTC, sem conversão de fuso.
 *  - INSTANTE (emitidaEm das notas): é um momento real. A nota emitida às 22h de 31/10 em
 *    Brasília é de outubro, embora já seja 01/11 em UTC. Aqui vale o fuso local.
 */

/** Intervalo [início, fim) de um mês para filtrar DATAS PURAS (pagoEm, vencimento). */
export function intervaloDataPura(ano: number, mes: number): { gte: Date; lt: Date } {
  return { gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) };
}

/** Intervalo [início, fim) de um mês para filtrar INSTANTES (emissão de nota), no fuso de Brasília. */
export function intervaloInstante(ano: number, mes: number): { gte: Date; lt: Date } {
  // Brasília não tem horário de verão desde 2019: UTC−3 fixo.
  return { gte: new Date(Date.UTC(ano, mes - 1, 1, 3)), lt: new Date(Date.UTC(ano, mes, 1, 3)) };
}

const dois = (n: number) => String(n).padStart(2, "0");

/** DD/MM/AAAA de uma DATA PURA — o dia gravado, sem conversão de fuso. */
export function fmtDataPura(d: Date | null | undefined): string {
  if (!d) return "";
  return `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** DD/MM/AAAA de um INSTANTE, no fuso de Brasília. */
export function fmtInstante(d: Date | null | undefined): string {
  if (!d) return "";
  const brasilia = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return fmtDataPura(brasilia);
}

/** Competência por extenso para títulos ("novembro/2026"). */
export function rotuloCompetencia(ano: number, mes: number): string {
  const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  return `${meses[mes - 1]}/${ano}`;
}
