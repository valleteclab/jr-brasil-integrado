import { NextResponse } from "next/server";
import { archiveFormaPagamento, updateFormaPagamento } from "@/domains/finance/application/payment-config-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Atualiza uma forma de pagamento; só os campos enviados mudam (nome, tipo, contaBancariaId da própria empresa, ordem, ativo). Gera auditoria.
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const forma = await updateFormaPagamento(scope, params.id, await request.json());
    return NextResponse.json({ id: forma.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível atualizar a forma de pagamento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}

// Inativa (arquiva) a forma de pagamento: ativo=false, some dos seletores operacionais. Reversível via PUT com ativo=true. Gera auditoria.
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const result = await archiveFormaPagamento(scope, params.id);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível inativar a forma de pagamento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
