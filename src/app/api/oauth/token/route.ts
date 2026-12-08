import { NextResponse } from "next/server";
import { CORS, OAuthErro, lerParametros, trocarToken } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

const SEM_CACHE = { ...CORS, "cache-control": "no-store", pragma: "no-cache" };

// Endpoint de token OAuth: authorization_code (PKCE S256 obrigatório) e refresh_token
// (rotativo). Corpo form-urlencoded (padrão) ou JSON.
export async function POST(request: Request) {
  try {
    const params = await lerParametros(request);
    const r = await trocarToken(params, request.headers.get("authorization"));
    return NextResponse.json(r, { headers: SEM_CACHE });
  } catch (e) {
    const erro = e instanceof OAuthErro ? e : new OAuthErro("server_error", "Falha ao emitir token.", 500);
    return NextResponse.json(erro.toJSON(), { status: erro.status, headers: SEM_CACHE });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
