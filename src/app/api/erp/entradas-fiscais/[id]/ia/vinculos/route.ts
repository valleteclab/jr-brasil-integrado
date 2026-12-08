import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { suggestFiscalEntryLinksWithAi } from "@/domains/products/application/fiscal-entry-use-cases";

type RouteContext = {
  params: {
    id: string;
  };
};

// Sugere por IA o produto do catalogo a vincular a cada item da entrada fiscal (itemId, produtoId,
// confianca, motivo). Apenas retorna sugestoes; nao grava nada.
export async function POST(_request: Request, context: RouteContext) {
  try {
    await requireModulo("entradas-fiscais");
    const scope = await getDevelopmentTenantScope();
    const suggestions = await suggestFiscalEntryLinksWithAi(scope, context.params.id);

    return NextResponse.json({ suggestions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível sugerir vínculos com IA.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
