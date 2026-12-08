import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { fecharCaixa, CaixaError } from "@/domains/cashier/application/cashier-use-cases";

// Fecha o caixa aberto e devolve o resumo do turno e a diferença entre o dinheiro contado e o esperado.
// Corpo opcional: saldoFinalInformado (dinheiro contado na gaveta) e observacao.
// Depois de fechado, o turno não aceita mais lançamentos nem estornos.
export async function POST(request: Request) {
  try {
    await requireModulo("caixa");
    const scope = await getDevelopmentTenantScope();
    const body = (await request.json().catch(() => ({}))) as { saldoFinalInformado?: number; observacao?: string };
    const result = await fecharCaixa(scope, body);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao fechar o caixa.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof CaixaError ? 400 : 500) });
  }
}
