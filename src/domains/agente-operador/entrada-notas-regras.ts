import type { FinalidadeEntrada } from "@prisma/client";

/**
 * Regras do agente operador para decidir se uma NF-e de entrada pode ser LANÇADA SOZINHA.
 *
 * Princípio: o agente só faz o que uma pessoa faria sem pensar duas vezes. Qualquer dúvida
 * (vínculo novo, finalidade adivinhada, nota fora do padrão, valor alto) vira PENDÊNCIA com o
 * motivo explicado, e a pessoa resolve na tela de conferência como sempre fez.
 *
 * Sem I/O: recebe a entrada já carregada para poder ser testada isoladamente.
 */

/** Confiança mínima do vínculo item→produto para movimentar estoque sem revisão humana. */
export const CONFIANCA_MINIMA_VINCULO = 90;

/**
 * Origens de finalidade aceitas sem revisão: memória do próprio produto, regra De/Para cadastrada
 * pela empresa, ou escolha manual. HEURISTICA e IA são palpites — viram pendência.
 */
const ORIGENS_FINALIDADE_CONFIAVEIS = new Set(["PRODUTO_FISCAL", "DEPARA", "MANUAL"]);

/**
 * Finalidades que o agente lança sozinho. As demais têm efeito fiscal/financeiro especial
 * (devolução, transferência, retorno, bonificação sem pagamento, imobilizado com CIAP) e ficam
 * para uma pessoa.
 */
const FINALIDADES_AUTOMATICAS = new Set<FinalidadeEntrada>([
  "REVENDA",
  "USO_CONSUMO",
  "INDUSTRIALIZACAO",
  "MATERIAL_SERVICO_ICMS",
  "MATERIAL_SERVICO_ISS",
  "COMBUSTIVEL_LUBRIFICANTE"
]);

export type EntradaParaAvaliar = {
  status: string;
  totalNota: number;
  naturezaOperacao?: string | null;
  itens: Array<{
    itemNumero: number;
    descricaoFornecedor: string;
    cfop: string | null;
    ncm: string | null;
    quantidade: number;
    produtoId: string | null;
    confiancaVinculo: number | null;
    revisarVinculo: boolean;
    finalidade: FinalidadeEntrada | null;
    finalidadeOrigem: string | null;
    movimentaEstoque: boolean;
  }>;
  parcelas: Array<{ valor: number; vencimento: Date | null }>;
};

export type AvaliacaoEntrada = { pode: true } | { pode: false; motivos: string[] };

const DEVOLUCAO_SUFIXOS = new Set(["201", "202", "410", "411"]);

function cfopDevolucao(cfop: string | null): boolean {
  const digitos = (cfop ?? "").replace(/\D/g, "");
  return digitos.length === 4 && DEVOLUCAO_SUFIXOS.has(digitos.slice(1));
}

export function avaliarEntradaParaLancamento(
  entrada: EntradaParaAvaliar,
  opts: { valorMaximo?: number | null } = {}
): AvaliacaoEntrada {
  const motivos: string[] = [];

  if (entrada.status !== "AGUARDANDO_CONFERENCIA") {
    return { pode: false, motivos: [`A nota está em ${entrada.status}; o agente só lança notas aguardando conferência.`] };
  }
  if (!entrada.itens.length) motivos.push("Nota sem itens.");

  if (opts.valorMaximo != null && entrada.totalNota > opts.valorMaximo) {
    motivos.push(
      `Valor da nota (${moeda(entrada.totalNota)}) acima do teto para lançar sozinho (${moeda(opts.valorMaximo)}).`
    );
  }
  if (/devolu[çc][ãa]o|devolvid/i.test(entrada.naturezaOperacao ?? "") || entrada.itens.some((i) => cfopDevolucao(i.cfop))) {
    motivos.push("Nota de devolução: precisa de conferência manual.");
  }

  // Um motivo por item (com todos os problemas dele), para a pendência ler como uma lista curta.
  for (const item of entrada.itens) {
    const problemas: string[] = [];
    if (!(item.quantidade > 0)) problemas.push("quantidade inválida");
    if (!item.finalidade) {
      problemas.push("sem finalidade definida");
    } else {
      if (!FINALIDADES_AUTOMATICAS.has(item.finalidade)) {
        problemas.push(`finalidade ${item.finalidade} exige conferência manual`);
      }
      if (!ORIGENS_FINALIDADE_CONFIAVEIS.has(item.finalidadeOrigem ?? "")) {
        problemas.push(`finalidade ${item.finalidade} foi sugerida (${item.finalidadeOrigem ?? "sem origem"}), não confirmada`);
      }
    }
    if (item.movimentaEstoque) {
      if (!item.produtoId) {
        problemas.push("sem produto vinculado (o lançamento criaria um produto novo)");
      } else if (item.revisarVinculo || (item.confiancaVinculo ?? 0) < CONFIANCA_MINIMA_VINCULO) {
        problemas.push(`vínculo com o produto precisa de revisão (confiança ${item.confiancaVinculo ?? 0}%)`);
      }
      if (!item.ncm) problemas.push("sem NCM");
    }
    if (problemas.length) motivos.push(`Item ${item.itemNumero} (${item.descricaoFornecedor}): ${problemas.join("; ")}.`);
  }

  if (!entrada.parcelas.length) {
    motivos.push("Nota sem duplicatas no XML: informe a forma e o vencimento do pagamento.");
  } else {
    const soma = entrada.parcelas.reduce((total, p) => total + p.valor, 0);
    if (Math.abs(soma - entrada.totalNota) > 0.05) {
      motivos.push(`Parcelas (${moeda(soma)}) não fecham com o total da nota (${moeda(entrada.totalNota)}).`);
    }
    if (entrada.parcelas.some((p) => !p.vencimento || Number.isNaN(p.vencimento.getTime()))) {
      motivos.push("Parcela sem vencimento válido.");
    }
  }

  return motivos.length ? { pode: false, motivos } : { pode: true };
}

export function moeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
