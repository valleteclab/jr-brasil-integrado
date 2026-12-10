import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ContratoError, vincularNotasContrato } from "@/domains/contratos/contratos-use-cases";

// Vincula notas fiscais emitidas (NF-e/NFS-e) ao contrato: { notaIds: string[], vincular: true }.
// Com vincular=false desvincula. As notas vinculadas contam como faturado do contrato (e, se for obra,
// definem a modalidade da empreitada na apuração do Lucro Presumido).
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json().catch(() => ({}))) as { notaIds?: unknown; vincular?: unknown };
    const notaIds = Array.isArray(body.notaIds) ? body.notaIds.filter((x): x is string => typeof x === "string") : [];
    const r = await vincularNotasContrato(scope, params.id, notaIds, body.vincular !== false, session?.usuarioId);
    return NextResponse.json(r);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao vincular as notas.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 400 : 500) });
  }
}
