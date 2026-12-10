import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ContratoError, adicionarEmpenho } from "@/domains/contratos/contratos-use-cases";

// Registra nota de empenho do órgão no contrato: numero (ex.: 2026NE000123), data (AAAA-MM-DD),
// valor (anulação de empenho = valor negativo), descricao.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ empenho: await adicionarEmpenho(scope, params.id, body, session?.usuarioId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar o empenho.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 400 : 500) });
  }
}
