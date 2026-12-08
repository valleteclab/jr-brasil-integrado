import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { approveQuote } from "@/domains/sales-quote/application/quote-use-cases";

// Aprova o orcamento (status APROVADO), liberando a conversao em pedido. Sem corpo. Aceita RASCUNHO,
// EM_ANALISE ou AGUARDANDO_CLIENTE; se ja vencido, marca EXPIRADO e falha. Idempotente se ja aprovado.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("orcamentos");
    const scope = await getDevelopmentTenantScope();
    const result = await approveQuote(scope, params.id);
    return NextResponse.json({ id: result.id, status: result.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao aprovar orçamento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}
