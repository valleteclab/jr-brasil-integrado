import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ContratoError, adicionarAditivo } from "@/domains/contratos/contratos-use-cases";

// Registra termo aditivo no contrato: numero, tipo (PRAZO | VALOR | PRAZO_VALOR | SUPRESSAO | REAJUSTE |
// APOSTILAMENTO | OUTRO), dataAssinatura (AAAA-MM-DD), valor (acréscimo; supressão vira negativo),
// novaVigenciaFim (obrigatória em aditivo de prazo), descricao.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ aditivo: await adicionarAditivo(scope, params.id, body, session?.usuarioId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar o aditivo.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 400 : 500) });
  }
}
