import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ModuloBloqueadoError } from "@/lib/auth/tenant-features";
import { AgenteOperadorError, assertAgenteOperadorLiberado, executarCicloEmpresa, resumoCiclo } from "@/domains/agente-operador/agente-operador-use-cases";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Roda um ciclo do agente operador agora para a empresa atual (o mesmo que o cron faz de hora em
// hora): importa as NF-e recebidas, lança as de alta confiança e registra pendências.
export async function POST() {
  try {
    await requireModulo("entradas-fiscais");
    const scope = await getDevelopmentTenantScope();
    await assertAgenteOperadorLiberado(scope);
    const resultado = await executarCicloEmpresa(scope);
    if (!resultado) return NextResponse.json({ error: "O agente operador está desligado para esta empresa." }, { status: 409 });
    return NextResponse.json({ ok: true, resumo: resumoCiclo(resultado), ...resultado });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao executar o agente operador.";
    const status = error instanceof AgenteOperadorError ? 400 : error instanceof ModuloBloqueadoError ? 403 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
