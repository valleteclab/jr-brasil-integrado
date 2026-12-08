import { NextResponse } from "next/server";
import { requireModulo } from "@/lib/auth/session";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { authErrorStatus } from "@/lib/auth/http";
import { emitirMdfe, listarMdfe, listarNfesParaManifesto } from "@/domains/fiscal/application/mdfe-use-cases";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Lista os MDF-e da empresa (ultimos 100) e as NF-e autorizadas recentes disponiveis para vincular a um
// novo manifesto.
export async function GET() {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const [manifestos, notas] = await Promise.all([listarMdfe(scope), listarNfesParaManifesto(scope)]);
    return NextResponse.json({ manifestos, notas });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao listar MDF-e.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Emite MDF-e (modelo 58, carga propria) na SEFAZ com o certificado A1. Corpo: ufInicio, ufFim, percurso,
// municipioDescarga, veiculo (placa, tara), condutor (nome, cpf), chavesNfe, valorCarga, pesoBrutoKg.
// Autorizado e irreversivel (cancelar ou encerrar depois). Retorna 422 se rejeitado.
export async function POST(request: Request) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const resultado = await emitirMdfe(scope, await request.json());
    return NextResponse.json(resultado, { status: resultado.autorizado ? 200 : 422 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao emitir MDF-e.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
