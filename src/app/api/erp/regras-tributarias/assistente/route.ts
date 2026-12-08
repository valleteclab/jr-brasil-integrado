import { NextResponse } from "next/server";
import { suggestTaxRuleWithAi } from "@/domains/tax-rules/application/tax-rule-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Assistente fiscal por IA: envia o rascunho da regra (mesmos campos do POST) ao modelo de IA configurado e devolve
// { suggestion, warning } com campos sugeridos. Nao grava nada; revisar com o contador antes de salvar.
export async function POST(request: Request) {
  try {
    await requireModulo("regras-tributarias");
    const scope = await getDevelopmentTenantScope();
    const result = await suggestTaxRuleWithAi(scope, await request.json());

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível consultar o assistente fiscal.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
