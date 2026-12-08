import { NextResponse } from "next/server";
import { handleMcpRequest, type JsonRpcRequest } from "@/mcp/server";
import { resolveTenantFromApiKey } from "@/mcp/auth";
import { CORS, urlBase, wwwAuthenticate } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

/**
 * Transporte HTTP do servidor MCP (Streamable HTTP / JSON-RPC).
 * Autentica por `Authorization: Bearer <credencial>`: chave de API (ChaveApiAgente) ou
 * access token OAuth (login pelo claude.ai/ChatGPT; ver src/mcp/oauth.ts).
 * Aceita uma requisição JSON-RPC ou um batch (array). Notificações não respondem.
 */
export async function POST(request: Request, { params }: { params: { transport: string } }) {
  if (params.transport !== "http" && params.transport !== "sse") {
    return NextResponse.json({ error: "Transporte não suportado." }, { status: 404 });
  }

  const ctx = await resolveTenantFromApiKey(request.headers.get("authorization"));
  if (!ctx) {
    // O WWW-Authenticate aponta para a descoberta OAuth (RFC 9728): é assim que o claude.ai
    // e o ChatGPT iniciam o login. Clientes com chave de API não dependem disso.
    const temCredencial = Boolean(request.headers.get("authorization"));
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Credencial inválida ou ausente." } },
      {
        status: 401,
        headers: { ...CORS, "www-authenticate": wwwAuthenticate(urlBase(request), temCredencial ? "invalid_token" : undefined) }
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido." } },
      { status: 400 }
    );
  }

  if (Array.isArray(body)) {
    const responses = await Promise.all(body.map((r) => handleMcpRequest(r as JsonRpcRequest, ctx)));
    return NextResponse.json(responses.filter((r) => r !== null), { headers: CORS });
  }

  const response = await handleMcpRequest(body as JsonRpcRequest, ctx);
  // Notificação (sem id) → 202 sem corpo.
  if (response === null) return new NextResponse(null, { status: 202, headers: CORS });
  return NextResponse.json(response, { headers: CORS });
}

// Sem stream SSE do servidor: GET responde 405 (permitido pelo Streamable HTTP).
export async function GET() {
  return new NextResponse(null, { status: 405, headers: { ...CORS, allow: "POST, OPTIONS" } });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
