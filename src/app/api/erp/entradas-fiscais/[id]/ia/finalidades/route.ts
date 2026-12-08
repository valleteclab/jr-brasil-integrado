import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { suggestFiscalEntryFinalidadesWithAi } from "@/domains/products/application/fiscal-entry-use-cases";

type RouteContext = {
  params: {
    id: string;
  };
};

// Sugere por IA a finalidade de cada item da entrada fiscal (revenda, uso/consumo, imobilizado,
// industrializacao) a partir de descricao/NCM/CFOP. Apenas retorna sugestoes; nao grava nada.
export async function POST(_request: Request, context: RouteContext) {
  try {
    await requireModulo("entradas-fiscais");
    const scope = await getDevelopmentTenantScope();
    const suggestions = await suggestFiscalEntryFinalidadesWithAi(scope, context.params.id);

    return NextResponse.json({ suggestions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível sugerir finalidades com IA.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
