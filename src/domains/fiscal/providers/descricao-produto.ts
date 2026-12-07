/**
 * Descrição do produto na NF-e/NFC-e: o leiaute limita `xProd` a 120 caracteres.
 *
 * Passar disso é rejeição 215 (falha de schema) — a nota inteira volta, por causa de um item.
 * O caso real: "Lote 5 Telefone Celular: Processador: Octa-core (Snapdragon 8xx ou equivalente)
 * Memória: 6GB ou mais ..." — descrição de edital, com 165 caracteres.
 *
 * Cortar em silêncio perderia a especificação, que em venda para órgão público é justamente o que
 * prova que o item atende ao edital. Então o texto COMPLETO vai em `infAdProd` (informações
 * adicionais do produto, até 500 caracteres), que o DANFE imprime logo abaixo do item.
 */

export const MAX_XPROD = 120;
export const MAX_INF_AD_PROD = 500;

/**
 * Divide a descrição em `xProd` (até 120) e, se não couber, `infAdProd` com o texto completo.
 *
 * O corte do `xProd` cai no último espaço antes do limite, para não partir palavra ao meio — a
 * não ser que isso deixe o nome curto demais (menos da metade do limite), aí corta seco.
 * Recebe o texto JÁ saneado e ainda SEM escape XML: o limite do schema conta caracteres do
 * valor, e "&amp;" é um caractere só para ele.
 */
export function dividirDescricaoProduto(descricao: string): { xProd: string; infAdProd: string | null } {
  const texto = descricao.replace(/\s+/g, " ").trim();
  if (texto.length <= MAX_XPROD) return { xProd: texto, infAdProd: null };

  const ultimoEspaco = texto.lastIndexOf(" ", MAX_XPROD);
  const corte = ultimoEspaco >= MAX_XPROD / 2 ? ultimoEspaco : MAX_XPROD;
  return {
    xProd: texto.slice(0, corte).trim(),
    infAdProd: texto.slice(0, MAX_INF_AD_PROD).trim()
  };
}
