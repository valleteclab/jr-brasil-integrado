import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { confirmarGasto } from "@/domains/expenses/application/gasto-use-cases";

// Marca um gasto (ex.: cupom lido pela IA) como CONFIRMADO após revisão.
// Só muda o status; não lança no financeiro.
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("gastos");
    const scope = await getDevelopmentTenantScope();
    const result = await confirmarGasto(scope, params.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao confirmar gasto.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, message.includes("não encontrado") ? 400 : 500) });
  }
}
