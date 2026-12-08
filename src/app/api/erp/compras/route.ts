import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { createPurchaseOrder, PurchaseValidationError } from "@/domains/purchasing/application/purchase-use-cases";

// Cria um pedido de compra em RASCUNHO (não mexe em estoque nem financeiro).
// Corpo: fornecedorId, itens [{ produtoId, quantidade inteira, custoUnitario, fatorConversao?, unidadeCompra? }];
// opcionais depositoId, frete, condicaoPagamento, observacoes, previsaoEm.
export async function POST(request: Request) {
  try {
    await requireModulo("compras");
    const scope = await getDevelopmentTenantScope();
    const body = await request.json();
    const pedido = await createPurchaseOrder(scope, body);
    return NextResponse.json({ id: pedido.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar pedido de compra.";
    const status = authErrorStatus(error, error instanceof PurchaseValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
