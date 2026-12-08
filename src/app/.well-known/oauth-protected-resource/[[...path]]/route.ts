import { NextResponse } from "next/server";
import { CORS, metadadosRecurso, urlBase } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

// RFC 9728: metadados do recurso protegido (endpoint MCP). Atende também o caminho com
// sufixo (/.well-known/oauth-protected-resource/api/mcp/http), que alguns clientes pedem.
export async function GET(request: Request) {
  return NextResponse.json(metadadosRecurso(urlBase(request)), { headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
