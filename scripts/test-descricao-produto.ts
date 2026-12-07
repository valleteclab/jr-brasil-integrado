/**
 * Teste do corte da descrição do produto na NF-e — SEM REDE, SEM BANCO.
 * Cobre o caso real (rejeição 215 da Valleteclab, nota 387) e as bordas do limite de 120.
 */
import { dividirDescricaoProduto, MAX_XPROD, MAX_INF_AD_PROD } from "../src/domains/fiscal/providers/descricao-produto";

let falhas = 0;
function conferir(titulo: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok  " : "FALHA"} ${titulo}`);
  if (!ok) console.log(`      esperado ${JSON.stringify(esperado)}\n      obtido   ${JSON.stringify(obtido)}`);
}

// O caso que voltou com cStat 215.
const real =
  'Lote 5 Telefone Celular: Processador: Octa-core (Snapdragon 8xx ou equivalente) Memória: 6GB ou mais Armazenamento: 128GB ou mais, expansível via microSD Tela: 6.3"';
const r = dividirDescricaoProduto(real);
conferir("caso real: xProd cabe no schema", r.xProd.length <= MAX_XPROD, true);
conferir("caso real: xProd não parte palavra", real.startsWith(r.xProd) && real[r.xProd.length] === " ", true);
conferir("caso real: texto completo vai para infAdProd", r.infAdProd, real);

// Bordas do limite.
conferir("descrição curta fica inteira, sem infAdProd", dividirDescricaoProduto("CIMENTO 50KG"), { xProd: "CIMENTO 50KG", infAdProd: null });
const exato = "A".repeat(MAX_XPROD);
conferir("exatamente 120 não é cortado", dividirDescricaoProduto(exato), { xProd: exato, infAdProd: null });
const umAMais = "A".repeat(MAX_XPROD + 1);
conferir("121 sem espaço corta seco em 120", dividirDescricaoProduto(umAMais).xProd.length, MAX_XPROD);

// Espaço muito no começo não pode deixar o nome minúsculo.
const espacoCedo = "AB " + "X".repeat(200);
conferir("espaço cedo demais é ignorado e corta em 120", dividirDescricaoProduto(espacoCedo).xProd.length, MAX_XPROD);

// infAdProd também tem limite.
const enorme = "PALAVRA ".repeat(100);
conferir("infAdProd respeita 500", (dividirDescricaoProduto(enorme).infAdProd ?? "").length <= MAX_INF_AD_PROD, true);

// Espaços repetidos (comum em descrição colada de edital) não contam para o limite.
conferir("espaços repetidos são normalizados", dividirDescricaoProduto("CABO   COBRE  10MM").xProd, "CABO COBRE 10MM");

console.log(falhas === 0 ? "\nTodos os casos passaram." : `\n${falhas} caso(s) com falha.`);
process.exit(falhas === 0 ? 0 : 1);
