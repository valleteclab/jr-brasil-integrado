import type { Prisma } from "@prisma/client";
import type { TenantScope } from "@/lib/auth/dev-session";
import { custoMedioApos } from "./custo-medio";
import { getDefaultDeposito } from "@/domains/stock/application/stock-service";

/**
 * Ajuste de estoque de um item de entrada já processado — tirar ou pôr a quantidade da nota num
 * produto, refazendo o custo médio e deixando o movimento no histórico.
 *
 * Usado pela reclassificação de finalidade (o item passa a entrar/sair do estoque) e pela correção
 * de vínculo (o item estava no produto errado: sai de um, entra no outro). Os dois precisam da
 * mesma conta, e custo médio errado é o tipo de erro que só aparece meses depois, no relatório de
 * margem — então a conta mora num lugar só.
 */

/** Depósito onde o processamento da entrada fiscal lança o estoque. */
export const DEPOSITO_PADRAO_ENTRADA = "Galpão LEM-1 · Estoque geral";

/**
 * Depósito em que uma entrada fiscal lançou estoque. Usa o depósito do movimento
 * ENTRADA_FISCAL da própria nota (assim estorno e correções voltam ao mesmo lugar,
 * mesmo que o padrão da empresa tenha mudado depois). Sem movimento registrado,
 * cai no depósito padrão da empresa (Deposito.padrao), criando-o se faltar.
 */
export async function depositoDaEntrada(tx: Prisma.TransactionClient, scope: TenantScope, entradaId?: string | null) {
  if (entradaId) {
    const movimento = await tx.estoqueMovimento.findFirst({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, documentoTipo: "ENTRADA_FISCAL", documentoId: entradaId },
      select: { depositoId: true },
      orderBy: { criadoEm: "asc" }
    });
    if (movimento?.depositoId) {
      const deposito = await tx.deposito.findFirst({
        where: { id: movimento.depositoId, tenantId: scope.tenantId, empresaId: scope.empresaId }
      });
      if (deposito) return deposito;
    }
  }
  return getDefaultDeposito(tx, scope);
}

export class SaldoInsuficienteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SaldoInsuficienteError";
  }
}

export type AjusteEstoqueArgs = {
  produtoId: string;
  depositoId: string;
  quantidade: number;
  custoUnitario: number;
  custoTotal: number;
  remover: boolean;
  entradaId: string;
  itemId: string;
  sku: string;
  permiteNegativo: boolean;
  custoMedioAtual: number;
  descricao: string;
  /** Rótulo do documento no histórico do estoque (ex.: RECLASSIFICACAO_FINALIDADE). */
  documentoTipo: string;
};

export async function ajustarEstoqueItem(tx: Prisma.TransactionClient, scope: TenantScope, args: AjusteEstoqueArgs) {
  const chave = {
    tenantId_empresaId_produtoId_depositoId_controleKey: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      produtoId: args.produtoId,
      depositoId: args.depositoId,
      controleKey: "SEM_CONTROLE"
    }
  };

  const saldo = await tx.estoqueSaldo.findUnique({ where: chave });
  const anterior = Number(saldo?.quantidade ?? 0);
  const delta = args.remover ? -args.quantidade : args.quantidade;
  const posterior = anterior + delta;

  if (posterior < 0 && !args.permiteNegativo) {
    throw new SaldoInsuficienteError(
      `Saldo insuficiente para tirar o SKU ${args.sku} do estoque (saldo ${anterior}, precisa de ${args.quantidade}). ` +
        "O item provavelmente já foi vendido ou consumido — nesse caso a correção precisa ser feita pelo estorno da entrada."
    );
  }

  // Custo médio ponderado — a conta fica em `custo-medio.ts`, onde é testada.
  const custoMedio = custoMedioApos({
    saldoAnterior: anterior,
    custoMedioAnterior: args.custoMedioAtual,
    quantidade: args.quantidade,
    custoUnitario: args.custoUnitario,
    remover: args.remover
  });

  await tx.estoqueSaldo.upsert({
    where: chave,
    update: { quantidade: posterior },
    create: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      produtoId: args.produtoId,
      depositoId: args.depositoId,
      controleKey: "SEM_CONTROLE",
      quantidade: posterior
    }
  });

  await tx.estoqueMovimento.create({
    data: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      produtoId: args.produtoId,
      depositoId: args.depositoId,
      tipo: "AJUSTE",
      quantidade: delta,
      saldoAntes: anterior,
      saldoDepois: posterior,
      custoUnitario: args.custoUnitario,
      custoTotal: args.remover ? -args.custoTotal : args.custoTotal,
      documentoTipo: args.documentoTipo,
      documentoId: args.entradaId,
      // Idempotência por item + produto + sentido: corrigir e desfazer gera movimentos distintos.
      idempotencyKey: `${args.documentoTipo.toLowerCase()}:${args.itemId}:${args.produtoId}:${args.remover ? "saida" : "entrada"}:${Date.now()}`,
      observacoes: args.descricao
    }
  });

  await tx.produto.update({ where: { id: args.produtoId }, data: { custoMedio } });
}

/**
 * O que fazer com o saldo quando o item muda de produto e/ou de finalidade. Puro, para teste.
 *
 * Só "sai" de onde o item estava lançado no estoque; só "entra" onde ele passa a estar. Mesmo
 * produto e mesma condição de estoque → nada a fazer (a correção foi só de NCM/CFOP).
 */
export function decidirTransferencia(
  de: { produtoId: string | null; movimentava: boolean },
  para: { produtoId: string | null; movimenta: boolean }
): { sai: boolean; entra: boolean } {
  // Órfão: estava marcado como no estoque mas sem produto — o saldo dele ficou preso num produto
  // que já não se sabe qual é. Pôr no produto novo duplicaria a quantidade; fica para inventário.
  if (de.movimentava && !de.produtoId) return { sai: false, entra: false };
  const mesmoProduto = de.produtoId === para.produtoId;
  return {
    sai: Boolean(de.movimentava && de.produtoId && (!para.movimenta || !mesmoProduto)),
    entra: Boolean(para.movimenta && para.produtoId && (!de.movimentava || !mesmoProduto))
  };
}

/**
 * Leva o estoque de um item de entrada do produto errado para o certo.
 *
 * Cobre as três situações da correção de vínculo/finalidade:
 *   - movimentava antes e depois, mas trocou de produto → sai de um, entra no outro;
 *   - deixou de movimentar (virou uso e consumo) → só sai;
 *   - passou a movimentar (uso e consumo virou revenda) → só entra.
 * Sai primeiro: se o produto errado não tem mais o saldo (já vendeu), a correção para antes de
 * colocar quantidade no certo, e nada fica pela metade.
 */
export async function transferirEstoqueDoItem(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  args: {
    item: { id: string; quantidade: unknown; fatorConversao: unknown; valorUnitario: unknown; valorTotal: unknown };
    entrada: { id: string; numero: string | null };
    de: { produtoId: string | null; movimentava: boolean };
    para: { produtoId: string | null; movimenta: boolean };
  }
): Promise<{ saiu: boolean; entrou: boolean }> {
  const { item, entrada, de, para } = args;
  const { sai, entra } = decidirTransferencia(de, para);
  if (!sai && !entra) return { saiu: false, entrou: false };

  const deposito = await depositoDaEntrada(tx, scope, entrada.id);

  const fator = Number(item.fatorConversao) > 0 ? Number(item.fatorConversao) : 1;
  const quantidade = Number(item.quantidade) * fator;
  const custoUnitario = Number(item.valorUnitario) / fator;
  const custoTotal = Number(item.valorTotal);
  const ref = `NF-e ${entrada.numero || entrada.id}`;

  const carregar = (id: string) =>
    tx.produto.findFirst({
      where: { id, tenantId: scope.tenantId, empresaId: scope.empresaId },
      select: { id: true, sku: true, nome: true, custoMedio: true, precoCusto: true, permiteEstoqueNegativo: true }
    });

  const origem = sai ? await carregar(de.produtoId as string) : null;
  const destino = entra ? await carregar(para.produtoId as string) : null;

  if (origem) {
    await ajustarEstoqueItem(tx, scope, {
      produtoId: origem.id,
      depositoId: deposito.id,
      quantidade,
      custoUnitario,
      custoTotal,
      remover: true,
      entradaId: entrada.id,
      itemId: item.id,
      sku: origem.sku,
      permiteNegativo: origem.permiteEstoqueNegativo,
      custoMedioAtual: Number(origem.custoMedio ?? origem.precoCusto ?? custoUnitario),
      descricao: `Correção de vínculo da ${ref}: item estava no produto errado${destino ? ` — vai para ${destino.sku} ${destino.nome}` : ""}.`,
      documentoTipo: "CORRECAO_VINCULO_ENTRADA"
    });
  }
  if (destino) {
    await ajustarEstoqueItem(tx, scope, {
      produtoId: destino.id,
      depositoId: deposito.id,
      quantidade,
      custoUnitario,
      custoTotal,
      remover: false,
      entradaId: entrada.id,
      itemId: item.id,
      sku: destino.sku,
      permiteNegativo: destino.permiteEstoqueNegativo,
      custoMedioAtual: Number(destino.custoMedio ?? destino.precoCusto ?? custoUnitario),
      descricao: `Correção de vínculo da ${ref}${origem ? `: veio de ${origem.sku} ${origem.nome}` : ": item passou a entrar no estoque"}.`,
      documentoTipo: "CORRECAO_VINCULO_ENTRADA"
    });
  }
  return { saiu: Boolean(origem), entrou: Boolean(destino) };
}
