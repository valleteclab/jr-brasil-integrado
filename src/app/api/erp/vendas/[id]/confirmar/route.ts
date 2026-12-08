import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { confirmSale } from "@/domains/sales/application/sale-use-cases";

// Confirma o pedido (RASCUNHO ou AGUARDANDO_PAGAMENTO -> AGUARDANDO_NOTA): BAIXA o estoque reservado, gera contas a
// receber pela condicao de pagamento (se ha cliente), cria comissao e, se forma BOLETO, emite os boletos. Sem corpo.
// Venda a prazo exige cliente liberado para faturado.
export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await requireModulo("vendas");
    const scope = await getDevelopmentTenantScope();
    const pedido = await confirmSale(scope, params.id);
    return NextResponse.json({ id: pedido.id, status: pedido.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao confirmar venda.";
    const isValidation =
      message.includes("não encontrado") ||
      message.includes("Somente") ||
      message.includes("não pode");
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, isValidation ? 400 : 500) });
  }
}
