import { NextResponse } from "next/server";
import { CORS, OAuthErro, registrarCliente } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

// RFC 7591: registro dinâmico de cliente OAuth (claude.ai, ChatGPT, clientes MCP). Só cria
// o client_id; acesso a dados exige depois o consentimento de um usuário logado no ERP.
export async function POST(request: Request) {
  try {
    const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!corpo || typeof corpo !== "object") throw new OAuthErro("invalid_client_metadata", "Corpo JSON obrigatório.");
    return NextResponse.json(await registrarCliente(corpo), { status: 201, headers: CORS });
  } catch (e) {
    const erro = e instanceof OAuthErro ? e : new OAuthErro("server_error", "Falha no registro.", 500);
    return NextResponse.json(erro.toJSON(), { status: erro.status, headers: CORS });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
