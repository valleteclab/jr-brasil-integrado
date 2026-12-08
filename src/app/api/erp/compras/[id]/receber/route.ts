import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { receivePurchaseOrder, PurchaseValidationError } from "@/domains/purchasing/application/purchase-use-cases";

type RouteContext = { params: Promise<{ id: string }> };

// Recebe o pedido de compra (total ou parcial): dá entrada no estoque, atualiza o custo médio e marca RECEBIDO ou PARCIAL.
// Corpo: itens [{ itemId, quantidadeRecebida }] na unidade de compra (não pode exceder o pedido), depositoId opcional,
// gerarContaPagar e vencimento (padrão +30 dias) para criar a conta a pagar do valor recebido. Não há estorno por esta rota.
export async function POST(request: Request, context: RouteContext) {
  try {
    await requireModulo("compras");
    const { id } = await context.params;
    const scope = await getDevelopmentTenantScope();
    const body = await request.json();
    const result = await receivePurchaseOrder(scope, id, body);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar recebimento.";
    const status = authErrorStatus(error, error instanceof PurchaseValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
