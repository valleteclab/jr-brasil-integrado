/**
 * Teste da decisão de transferência de estoque na correção de vínculo — SEM REDE, SEM BANCO.
 * Os casos são os de novembro/2026 da Valleteclab.
 */
import { decidirTransferencia } from "../src/domains/products/application/estoque-ajuste";

let falhas = 0;
function conferir(titulo: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok  " : "FALHA"} ${titulo}`);
  if (!ok) console.log(`      esperado ${JSON.stringify(esperado)}\n      obtido   ${JSON.stringify(obtido)}`);
}

// Mini CPU lançada na BRITA (revenda) → produto certo (revenda): sai de um, entra no outro.
conferir("revenda trocando de produto: sai e entra", decidirTransferencia({ produtoId: "brita", movimentava: true }, { produtoId: "minicpu", movimenta: true }), { sai: true, entra: true });
// Nota 330: Mini CPU como uso e consumo (nunca entrou no estoque) → revenda: só entra.
conferir("uso e consumo virando revenda: só entra", decidirTransferencia({ produtoId: "cimento", movimentava: false }, { produtoId: "minicpu", movimenta: true }), { sai: false, entra: true });
// Braçadeira em uso e consumo saindo do CIMENTO e ficando sem produto: nada a mover.
conferir("uso e consumo desvinculado: nada", decidirTransferencia({ produtoId: "cimento", movimentava: false }, { produtoId: null, movimenta: false }), { sai: false, entra: false });
// Material de serviço que vira uso e consumo: só sai.
conferir("deixou de entrar no estoque: só sai", decidirTransferencia({ produtoId: "x", movimentava: true }, { produtoId: "x", movimenta: false }), { sai: true, entra: false });
// Troca 1126 → 1128 no mesmo produto: os dois movimentam, mesmo produto → não mexe.
conferir("só troca de CFOP no mesmo produto: nada", decidirTransferencia({ produtoId: "x", movimentava: true }, { produtoId: "x", movimenta: true }), { sai: false, entra: false });
// Item órfão (sem produto, mas marcado como no estoque): o saldo dele está preso num produto que já
// não se sabe qual é. Colocar no produto novo duplicaria a quantidade — não mexe.
conferir("órfão ganhando produto: não mexe (evita duplicar)", decidirTransferencia({ produtoId: null, movimentava: true }, { produtoId: "novo", movimenta: true }), { sai: false, entra: false });

console.log(falhas === 0 ? "\nTodos os casos passaram." : `\n${falhas} caso(s) com falha.`);
process.exit(falhas === 0 ? 0 : 1);
