/**
 * VL_OPR do C190 (Guia Prático): mercadoria líquida + frete/seguro/outras + ICMS-ST/FCP-ST + IPI.
 * A soma dos C190 de um documento tem de fechar com o VL_DOC do C100. Antes ficavam de fora as
 * despesas acessórias e os tributos destacados sem crédito (IPI não recuperável, ST retida na
 * entrada) — caso da NF-e 2618870 da Valleteclab (IPI de R$ 38,76) no relatório de nov/2026.
 */
import assert from "node:assert/strict";
import { valoresOperacaoDoDocumento } from "../src/domains/fiscal/sped/gerador";
import type { SpedDocumento, SpedDocumentoItem } from "../src/domains/fiscal/sped/types";

function item(over: Partial<SpedDocumentoItem>): SpedDocumentoItem {
  return {
    numeroItem: 1, codigoItem: "X", descricaoComplementar: null, quantidade: 1, unidade: "UN",
    valorItem: 0, valorDesconto: 0, movimentaEstoque: true, cfop: "2102", cstIcms: "090",
    baseIcms: 0, aliquotaIcms: 0, valorIcms: 0, baseIcmsSt: 0, aliquotaIcmsSt: 0, valorIcmsSt: 0,
    valorReducaoBc: 0, cstIpi: null, baseIpi: 0, aliquotaIpi: 0, valorIpi: 0, cstPis: null, basePis: 0,
    aliquotaPis: 0, valorPis: 0, cstCofins: null, baseCofins: 0, aliquotaCofins: 0, valorCofins: 0,
    antecipacaoParcial: 0, ...over
  };
}

function doc(itens: SpedDocumentoItem[], over: Partial<SpedDocumento> = {}): SpedDocumento {
  return { tipo: "ENTRADA", modelo: "55", cancelado: false, itens, valorFrete: 0, valorSeguro: 0, outrasDespesas: 0, ...over } as SpedDocumento;
}

const soma = (v: number[]) => Math.round(v.reduce((s, x) => s + x, 0) * 100) / 100;

// 1) Entrada sem crédito de IPI: IPI destacado (não recuperável) entra no VL_OPR.
const d1 = doc([item({ valorItem: 1000, valorAdicionalOperacao: 38.76 })]);
assert.deepEqual(valoresOperacaoDoDocumento(d1), [1038.76]);

// 2) Frete + seguro + outras rateados pelo valor dos itens; o resto do arredondamento no último.
const d2 = doc([item({ valorItem: 100 }), item({ numeroItem: 2, valorItem: 200, valorDesconto: 10 }), item({ numeroItem: 3, valorItem: 33.33 })], {
  valorFrete: 10, valorSeguro: 0.01, outrasDespesas: 5
});
const v2 = valoresOperacaoDoDocumento(d2);
assert.equal(soma(v2), Math.round((100 + 190 + 33.33 + 15.01) * 100) / 100, JSON.stringify(v2));

// 3) ST retida na entrada (sem crédito) e FCP-ST compõem o VL_OPR; ST de saída já vem no item.
const d3 = doc([item({ valorItem: 615, valorAdicionalOperacao: 110.7 }), item({ numeroItem: 2, valorItem: 50, valorIcmsSt: 9, valorIpi: 2.5 })]);
assert.deepEqual(valoresOperacaoDoDocumento(d3), [725.7, 61.5]);

// 4) Documento sem acessórios nem tributos extras: igual ao valor líquido (comportamento anterior).
assert.deepEqual(valoresOperacaoDoDocumento(doc([item({ valorItem: 80, valorDesconto: 5 })])), [75]);

console.log("OK VL_OPR: IPI não recuperável, despesas acessórias rateadas, ST retida, sem extras");
