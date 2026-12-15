import { prisma } from "@/lib/db/prisma";
import { scopedByTenantCompanyAmbiente, type TenantScope } from "@/lib/auth/dev-session";
import {
  fmtDataPura,
  fmtInstante,
  intervaloDataPura,
  intervaloInstante,
  rotuloCompetencia
} from "./fechamento-contabil-datas";

/**
 * FECHAMENTO DO MÊS PARA A CONTABILIDADE — o que a empresa montava à mão em planilha:
 *   1. notas emitidas no mês;
 *   2. notas pagas (o que os clientes pagaram);
 *   3. despesas de cada conta e de cada cartão.
 *
 * Diferente do "pacote contábil", que lista contas por VENCIMENTO, aqui vale o PAGAMENTO: é o que
 * saiu e entrou de fato, e é como a contabilidade confere com extrato e fatura.
 *
 * As despesas vêm das contas pagas (situação atual), não dos movimentos brutos: uma baixa estornada
 * e refeita gera três movimentos, e somar movimentos contaria a despesa duas vezes.
 */

export type LinhaNota = { data: string; modelo: string; numero: string; cliente: string; valor: number; status: string };
export type LinhaRecebimento = { data: string; cliente: string; nota: string; descricao: string; conta: string; valor: number };
export type LinhaDespesa = {
  data: string;
  favorecido: string;
  descricao: string;
  nota: string;
  classificacao: string;
  formaPagamento: string;
  valor: number;
};
export type GrupoDespesa = { conta: string; tipo: string; linhas: LinhaDespesa[]; total: number };

export type FechamentoContabilReport = {
  ano: number;
  mes: number;
  competencia: string;
  notasEmitidas: LinhaNota[];
  totalNotasEmitidas: number;
  /** Canceladas/rejeitadas do mês — listadas à parte, fora do total. */
  notasNaoValidas: LinhaNota[];
  recebimentos: LinhaRecebimento[];
  totalRecebimentos: number;
  despesas: GrupoDespesa[];
  totalDespesas: number;
  avisos: string[];
};

const MODELO: Record<string, string> = { NFE: "NF-e", NFCE: "NFC-e", NFSE: "NFS-e" };
const TIPO_CONTA: Record<string, string> = { CORRENTE: "Conta corrente", CAIXA: "Caixa", CARTAO: "Cartão de crédito", POUPANCA: "Poupança" };
const SEM_CONTA = "Sem conta informada";

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export async function fechamentoContabilReport(
  scope: TenantScope,
  params: { ano: number; mes: number }
): Promise<FechamentoContabilReport> {
  const { ano, mes } = params;
  const base = scopedByTenantCompanyAmbiente(scope);
  const instante = intervaloInstante(ano, mes);
  const dataPura = intervaloDataPura(ano, mes);

  const [notas, receber, pagar] = await Promise.all([
    prisma.notaFiscal.findMany({
      where: { ...base, emitidaEm: { gte: instante.gte, lt: instante.lt } },
      orderBy: { emitidaEm: "asc" },
      select: { modelo: true, numero: true, numeroNfse: true, status: true, destinatarioNome: true, emitidaEm: true, total: true }
    }),
    prisma.contaReceber.findMany({
      where: { ...base, pagoEm: { gte: dataPura.gte, lt: dataPura.lt }, status: { in: ["PAGO", "PARCIAL"] } },
      orderBy: { pagoEm: "asc" },
      select: {
        pagoEm: true,
        valorPago: true,
        valor: true,
        descricao: true,
        numeroDocumento: true,
        cliente: { select: { razaoSocial: true, nomeFantasia: true } },
        notaFiscal: { select: { numero: true, numeroNfse: true } },
        contaBancaria: { select: { nome: true } }
      }
    }),
    prisma.contaPagar.findMany({
      where: { ...base, pagoEm: { gte: dataPura.gte, lt: dataPura.lt }, status: { in: ["PAGO", "PARCIAL"] } },
      orderBy: { pagoEm: "asc" },
      select: {
        pagoEm: true,
        valorPago: true,
        valor: true,
        descricao: true,
        numeroDocumento: true,
        formaPagamento: true,
        fornecedor: { select: { razaoSocial: true, nomeFantasia: true } },
        entradaFiscal: { select: { numero: true } },
        classificacao: { select: { nome: true } },
        contaBancaria: { select: { nome: true, tipo: true } }
      }
    })
  ]);

  // 1) Notas emitidas — o número oficial da NFS-e (nNFSe) é o que o tomador e o portal conhecem.
  const paraLinhaNota = (n: (typeof notas)[number]): LinhaNota => ({
    data: fmtInstante(n.emitidaEm),
    modelo: MODELO[n.modelo] ?? n.modelo,
    numero: n.numeroNfse || n.numero || "",
    cliente: n.destinatarioNome ?? "",
    valor: Number(n.total),
    status: n.status
  });
  const notasEmitidas = notas.filter((n) => n.status === "AUTORIZADA").map(paraLinhaNota);
  const notasNaoValidas = notas.filter((n) => n.status === "CANCELADA" || n.status === "REJEITADA" || n.status === "DENEGADA").map(paraLinhaNota);

  // 2) Notas pagas — o que o cliente pagou no mês.
  const recebimentos: LinhaRecebimento[] = receber.map((r) => ({
    data: fmtDataPura(r.pagoEm),
    cliente: r.cliente?.razaoSocial || r.cliente?.nomeFantasia || "",
    nota: r.notaFiscal?.numeroNfse || r.notaFiscal?.numero || r.numeroDocumento || "",
    descricao: r.descricao ?? "",
    conta: r.contaBancaria?.nome ?? SEM_CONTA,
    valor: Number(r.valorPago ?? r.valor)
  }));

  // 3) Despesas por conta/cartão — cada conta financeira vira um bloco, como na planilha.
  const grupos = new Map<string, GrupoDespesa>();
  for (const p of pagar) {
    const conta = p.contaBancaria?.nome ?? SEM_CONTA;
    const grupo = grupos.get(conta) ?? {
      conta,
      tipo: p.contaBancaria ? TIPO_CONTA[p.contaBancaria.tipo] ?? p.contaBancaria.tipo : "—",
      linhas: [],
      total: 0
    };
    const valor = Number(p.valorPago ?? p.valor);
    grupo.linhas.push({
      data: fmtDataPura(p.pagoEm),
      favorecido: p.fornecedor?.razaoSocial || p.fornecedor?.nomeFantasia || "",
      descricao: p.descricao ?? "",
      nota: p.entradaFiscal?.numero || p.numeroDocumento || "",
      classificacao: p.classificacao?.nome ?? "",
      formaPagamento: p.formaPagamento ?? "",
      valor
    });
    grupo.total = round2(grupo.total + valor);
    grupos.set(conta, grupo);
  }
  // Contas reais primeiro, em ordem alfabética; "sem conta" por último, porque é pendência.
  const despesas = Array.from(grupos.values()).sort((a, b) =>
    a.conta === SEM_CONTA ? 1 : b.conta === SEM_CONTA ? -1 : a.conta.localeCompare(b.conta, "pt-BR")
  );

  const totalNotasEmitidas = round2(notasEmitidas.reduce((s, n) => s + n.valor, 0));
  const totalRecebimentos = round2(recebimentos.reduce((s, r) => s + r.valor, 0));
  const totalDespesas = round2(despesas.reduce((s, g) => s + g.total, 0));

  const avisos: string[] = [];
  if (notasEmitidas.length > 0 && recebimentos.length === 0) {
    avisos.push(
      "Nenhum recebimento registrado no mês. As notas emitidas não estão gerando contas a receber, ou os pagamentos dos clientes não foram baixados — sem isso, este bloco fica vazio."
    );
  }
  const semConta = grupos.get(SEM_CONTA);
  if (semConta) {
    avisos.push(
      `${semConta.linhas.length} despesa(s) paga(s) sem a conta de pagamento informada (${semConta.total.toFixed(2).replace(".", ",")}). Informe a conta ou o cartão para elas entrarem no bloco certo.`
    );
  }

  return {
    ano,
    mes,
    competencia: rotuloCompetencia(ano, mes),
    notasEmitidas,
    totalNotasEmitidas,
    notasNaoValidas,
    recebimentos,
    totalRecebimentos,
    despesas,
    totalDespesas,
    avisos
  };
}

/** CSV para o Excel: separador ";", vírgula decimal e BOM para os acentos abrirem certos. */
export function fechamentoContabilCsv(r: FechamentoContabilReport): string {
  const v = (n: number) => n.toFixed(2).replace(".", ",");
  const c = (s: string) => (/[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const linhas: string[] = [];
  linhas.push(`Fechamento para a contabilidade;${r.competencia}`);
  linhas.push("");
  linhas.push("NOTAS EMITIDAS");
  linhas.push("Data;Modelo;Número;Cliente;Valor");
  for (const n of r.notasEmitidas) linhas.push([n.data, n.modelo, n.numero, c(n.cliente), v(n.valor)].join(";"));
  linhas.push(`;;;Total;${v(r.totalNotasEmitidas)}`);
  if (r.notasNaoValidas.length) {
    linhas.push("");
    linhas.push("NOTAS CANCELADAS / REJEITADAS (fora do total)");
    linhas.push("Data;Modelo;Número;Cliente;Valor;Situação");
    for (const n of r.notasNaoValidas) linhas.push([n.data, n.modelo, n.numero, c(n.cliente), v(n.valor), n.status].join(";"));
  }
  linhas.push("");
  linhas.push("NOTAS PAGAS (recebimentos)");
  linhas.push("Data;Cliente;Nota;Descrição;Conta;Valor");
  for (const x of r.recebimentos) linhas.push([x.data, c(x.cliente), x.nota, c(x.descricao), c(x.conta), v(x.valor)].join(";"));
  linhas.push(`;;;;Total;${v(r.totalRecebimentos)}`);
  for (const g of r.despesas) {
    linhas.push("");
    linhas.push(`DESPESAS — ${g.conta.toUpperCase()} (${g.tipo})`);
    linhas.push("Data;Favorecido;Descrição;Nota;Classificação;Forma de pagamento;Valor");
    for (const d of g.linhas) linhas.push([d.data, c(d.favorecido), c(d.descricao), d.nota, c(d.classificacao), c(d.formaPagamento), v(d.valor)].join(";"));
    linhas.push(`;;;;;Total;${v(g.total)}`);
  }
  linhas.push("");
  linhas.push(`RESUMO;Notas emitidas;${v(r.totalNotasEmitidas)}`);
  linhas.push(`;Recebimentos;${v(r.totalRecebimentos)}`);
  linhas.push(`;Despesas pagas;${v(r.totalDespesas)}`);
  return "﻿" + linhas.join("\r\n");
}
