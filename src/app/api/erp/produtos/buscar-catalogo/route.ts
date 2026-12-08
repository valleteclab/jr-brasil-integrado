import { NextResponse } from "next/server";
import { buscarProdutosCosmos } from "@/domains/products/application/cosmos-service";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Busca produtos no catalogo externo Cosmos (GTIN/descricao) para pre-preencher cadastro. Query: q (min. 3 caracteres).
// Retorna ate 15 resultados. Exige integracao Cosmos habilitada e token configurado. Somente leitura.
export async function GET(request: Request) {
  try {
    await requireModulo("produtos");
    const scope = await getDevelopmentTenantScope();
    const query = new URL(request.url).searchParams.get("q") ?? "";
    const produtos = await buscarProdutosCosmos(scope, query);
    return NextResponse.json({ produtos });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível buscar no catálogo.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
