import { NextResponse } from "next/server";
import { CORS, metadadosServidor, urlBase } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

// RFC 8414: metadados do servidor de autorização OAuth do MCP (endpoints, PKCE S256,
// registro dinâmico). Também responde ao caminho com sufixo.
export async function GET(request: Request) {
  return NextResponse.json(metadadosServidor(urlBase(request)), { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
