import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { completeFiscalOnboarding, FiscalOnboardingError } from "@/domains/fiscal/application/fiscal-onboarding-use-cases";

// Conclui o onboarding fiscal: grava identidade do emitente (razaoSocial, cnpj, IE/IM, regime, endereço, enderecoUf), ambiente
// (environment), séries/numeração, CSC e tipos de nota (emitNfe/emitNfce/emitNfse; IE p/ NF-e/NFC-e, IM+IBGE+LC116 p/ NFS-e).
// Por padrão gera a base tributária nacional (gerarBaseNacional=false evita). Retorna baselineRules criadas.
export async function POST(request: Request) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const result = await completeFiscalOnboarding(scope, await request.json());
    return NextResponse.json({ ok: true, baselineRules: result.baseline?.criadas ?? 0 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao concluir o onboarding fiscal.";
    const status = error instanceof FiscalOnboardingError ? 400 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
