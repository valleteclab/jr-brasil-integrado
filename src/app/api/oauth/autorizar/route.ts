import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { emitirCodigo, urlBase, urlNegada, validarPedido } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

// Decisão da tela de consentimento OAuth (form POST). Exige a sessão do ERP: o cookie é
// SameSite=strict, então um POST vindo de outro site chega sem sessão (proteção CSRF).
// Autorizar emite o código (10 min, uso único, PKCE) para a empresa ativa do usuário.
export async function POST(request: Request) {
  const form = await request.formData();
  const p = Object.fromEntries(
    ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource"].map(
      (k) => [k, form.get(k) ? String(form.get(k)) : undefined]
    )
  );
  const base = urlBase(request);

  const session = await getSession();
  if (!session?.scope) {
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as Array<[string, string]>).toString();
    return NextResponse.redirect(`${base}/login?voltar=${encodeURIComponent(`/oauth/autorizar?${qs}`)}`, 303);
  }

  const r = await validarPedido(p);
  if (!r.ok) {
    if (!r.fatal) return NextResponse.redirect(r.redirect, 303);
    return NextResponse.json({ error: r.mensagem }, { status: 400 });
  }

  if (form.get("decisao") !== "autorizar") return NextResponse.redirect(urlNegada(r.pedido), 303);

  const destino = await emitirCodigo(
    r.pedido,
    { usuarioId: session.usuarioId, tenantId: session.scope.tenantId, empresaId: session.scope.empresaId },
    base
  );
  return NextResponse.redirect(destino, 303);
}
