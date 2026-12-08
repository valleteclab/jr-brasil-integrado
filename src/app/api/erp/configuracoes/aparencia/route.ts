import { NextResponse } from "next/server";
import { getBranding, saveBranding, BrandingError } from "@/domains/company/application/branding-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Retorna a identidade visual da empresa no sistema: logoSistema (data URL), corDestaque (#RRGGBB) e slugLoja (endereço /loja/{slug}).
export async function GET() {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const branding = await getBranding(scope);
    return NextResponse.json(branding);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível carregar a aparência.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Atualiza a identidade visual. Corpo (todos opcionais; ausente = mantém, vazio/null = remove): logoSistema (data URL PNG/JPEG/WebP, ~300 KB),
// corDestaque (#RRGGBB), slugLoja (único entre empresas; muda a URL pública da loja). Gera auditoria.
export async function PUT(request: Request) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const branding = await saveBranding(scope, await request.json());
    return NextResponse.json(branding);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível salvar a aparência.";
    return NextResponse.json({ error: message }, { status: error instanceof BrandingError ? 400 : authErrorStatus(error) });
  }
}
