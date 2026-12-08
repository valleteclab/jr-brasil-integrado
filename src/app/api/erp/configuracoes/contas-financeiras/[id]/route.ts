import { NextResponse } from "next/server";
import { archiveContaFinanceira, updateContaFinanceira } from "@/domains/finance/application/payment-config-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Atualiza uma conta financeira (caixa/banco/cartão); só os campos enviados mudam. Valida chave Pix x tipoChavePix.
// Alterar saldoInicial ajusta saldoAtual pela mesma diferença (preserva movimentos) e registra auditoria AJUSTE_SALDO_INICIAL.
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const conta = await updateContaFinanceira(scope, params.id, await request.json());
    return NextResponse.json({ id: conta.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível atualizar a conta financeira.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}

// Inativa (arquiva) a conta financeira: marca ativo=false, sem apagar saldo nem movimentos. Reversível via PUT com ativo=true. Gera auditoria.
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const result = await archiveContaFinanceira(scope, params.id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível inativar a conta financeira.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
