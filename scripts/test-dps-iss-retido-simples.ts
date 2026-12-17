/**
 * ISS retido de empresa do Simples (ME/EPP) na NFS-e nacional — SEM REDE, SEM EMITIR.
 * Caso real: a Câmara de LEM recusou a NFS-e da Favorin (Simples) por falta da retenção do ISS.
 * Com retenção, a DPS precisa levar a alíquota da faixa do Simples (pAliq), senão o tomador retém 5%.
 * Uso: npx tsx scripts/test-dps-iss-retido-simples.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildDpsXml } from "../src/domains/fiscal/providers/nacional-provider";
import type { EmitInput, ProviderContext } from "../src/domains/fiscal/providers/types";

const input = (o: { regime: string; issRetido: boolean; aliq: number }) => ({
  document: {
    modelo: "NFSE", finalidade: "NORMAL", naturezaOperacao: "Prestacao de servico",
    ambiente: "HOMOLOGACAO", provedor: "NACIONAL", serie: "900",
    destinatario: {
      nome: "CAMARA MUNICIPAL", documento: "04214440000100", inscricaoEstadual: null, email: null,
      endereco: { logradouro: "AVENIDA OCTOGONAL", numero: "684", bairro: "JARDIM IMPERIAL", cep: "47864090", uf: "BA", codigoMunicipioIbge: "2919553" }
    },
    itens: [{ descricao: "Fusao em fibra optica", quantidade: 1, valorUnitario: 6147.6, desconto: 0, total: 6147.6, servico: true, itemListaServico: "01.07.01", codigoNbs: "115013000" }],
    retencoes: o.issRetido ? { issRetido: true } : null
  },
  emitter: { cnpj: "07391729000185", razaoSocial: "FAVORIN", codigoMunicipioIbge: "2919553", inscricaoMunicipal: null, regime: o.regime },
  numero: 5,
  totals: { valorServicos: 6147.6, valorIss: Math.round(6147.6 * o.aliq) / 100 },
  total: 6147.6,
  computed: [{ numeroItem: 1, cfop: null, taxes: { aliquotaIss: o.aliq, valorIss: Math.round(6147.6 * o.aliq) / 100 } }]
} as unknown as EmitInput);
const ctx = { ambiente: "HOMOLOGACAO", provedor: "NACIONAL", ibsCbsNfse: false } as unknown as ProviderContext;

const retido = buildDpsXml(input({ regime: "SIMPLES_NACIONAL", issRetido: true, aliq: 2.01 }), ctx).xml;
assert.ok(retido.includes("<tpRetISSQN>2</tpRetISSQN><pAliq>2.01</pAliq></tribMun>"), "Simples com ISS retido leva a alíquota logo após tpRetISSQN");

const naoRetido = buildDpsXml(input({ regime: "SIMPLES_NACIONAL", issRetido: false, aliq: 0 }), ctx).xml;
assert.ok(naoRetido.includes("<tpRetISSQN>1</tpRetISSQN></tribMun>"), "sem retenção nada muda (ISS no DAS)");

assert.throws(() => buildDpsXml(input({ regime: "SIMPLES_NACIONAL", issRetido: true, aliq: 0 }), ctx), /alíquota de ISS/, "Simples com retenção e sem alíquota não emite");

const presumido = buildDpsXml(input({ regime: "LUCRO_PRESUMIDO", issRetido: true, aliq: 0 }), ctx).xml;
assert.ok(!presumido.includes("<pAliq>"), "fora do Simples a alíquota vem parametrizada do município");

if (process.env.DPS_OUT) fs.writeFileSync(process.env.DPS_OUT, retido);
console.log("ISS retido no Simples: alíquota no DPS, bloqueio sem alíquota, demais casos inalterados. OK");
