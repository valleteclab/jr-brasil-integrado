import { NextResponse } from "next/server";
import { CORS, OAuthErro, lerParametros, revogarToken } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

// RFC 7009: revoga a autorização a partir do access ou refresh token. Responde 200 mesmo
// para token desconhecido (a RFC manda não revelar se existia).
export async function POST(request: Request) {
  try {
    await revogarToken(await lerParametros(request), request.headers.get("authorization"));
    return new NextResponse(null, { status: 200, headers: CORS });
  } catch (e) {
    const erro = e instanceof OAuthErro ? e : new OAuthErro("server_error", "Falha ao revogar.", 500);
    return NextResponse.json(erro.toJSON(), { status: erro.status, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
