import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ContratoError, excluirItemContrato } from "@/domains/contratos/contratos-use-cases";

// Exclui um aditivo (?tipo=aditivo) ou empenho (?tipo=empenho) lançado por engano no contrato.
export async function DELETE(request: Request, { params }: { params: { id: string; itemId: string } }) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const tipo = new URL(request.url).searchParams.get("tipo");
    if (tipo !== "aditivo" && tipo !== "empenho") throw new ContratoError("Informe tipo=aditivo ou tipo=empenho.");
    await excluirItemContrato(scope, params.id, tipo, params.itemId, session?.usuarioId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao excluir.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 400 : 500) });
  }
}
