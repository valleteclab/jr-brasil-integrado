/**
 * Teste do OAuth 2.1 do MCP (src/mcp/oauth.ts) com banco (DATABASE_URL + seed):
 * registro dinâmico, validação do pedido, código + PKCE S256, troca, reuso de código,
 * refresh rotativo, revogação, uso do token no MCP e usuário desativado.
 * Cria e remove os próprios dados. Uso: npx tsx scripts/test-mcp-oauth.ts
 */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

function b64url(b: Buffer) {
  return b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("Sem DATABASE_URL: teste OAuth pulado.");
    return;
  }
  const { prisma } = await import("../src/lib/db/prisma");
  const o = await import("../src/mcp/oauth");
  const { resolveTenantFromApiKey } = await import("../src/mcp/auth");
  const { handleMcpRequest } = await import("../src/mcp/server");

  const admin = await prisma.usuario.findFirst({
    where: { vinculos: { some: { ativo: true, perfil: { nome: { in: ["SUPER_ADMIN", "COMPANY_ADMIN", "TENANT_ADMIN"] } } } } },
    include: { vinculos: { where: { ativo: true }, take: 1 } }
  });
  assert.ok(admin, "Seed sem admin.");
  const v = admin.vinculos[0];
  const usuario = { usuarioId: admin.id, tenantId: v.tenantId, empresaId: v.empresaId! };
  const base = "https://erp.exemplo.test";
  const clientes: string[] = [];
  const usuariosCriados: string[] = [];

  const esperarErro = async (fn: () => Promise<unknown>, codigo: string) => {
    await assert.rejects(fn, (e: unknown) => e instanceof o.OAuthErro && e.codigo === codigo);
  };

  try {
    // Metadados
    const meta = o.metadadosServidor(base);
    assert.equal(meta.issuer, base);
    assert.deepEqual(meta.code_challenge_methods_supported, ["S256"]);
    assert.equal(o.metadadosRecurso(base).resource, `${base}/api/mcp/http`);
    assert.match(o.wwwAuthenticate(base), /resource_metadata="https:\/\/erp\.exemplo\.test\/\.well-known\/oauth-protected-resource"/);

    // Registro dinâmico
    await esperarErro(() => o.registrarCliente({ redirect_uris: ["http://evil.example/cb"] }), "invalid_redirect_uri");
    await esperarErro(() => o.registrarCliente({ redirect_uris: [] }), "invalid_redirect_uri");
    const reg = await o.registrarCliente({ client_name: "Teste OAuth", redirect_uris: ["https://cliente.test/cb", "http://localhost:6274/cb"] });
    clientes.push(reg.client_id);
    assert.ok(!("client_secret" in reg), "cliente público sem segredo");
    console.log("OK metadados e registro dinâmico");

    // Pedido de autorização
    const verifier = b64url(randomBytes(32));
    const challenge = b64url(createHash("sha256").update(verifier).digest());
    const pedidoBase = {
      response_type: "code",
      client_id: reg.client_id,
      redirect_uri: "https://cliente.test/cb",
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "xyz"
    };
    const fatal = await o.validarPedido({ ...pedidoBase, redirect_uri: "https://evil.test/cb" });
    assert.ok(!fatal.ok && fatal.fatal, "redirect não registrado nunca redireciona");
    const semPkce = await o.validarPedido({ ...pedidoBase, code_challenge: undefined });
    assert.ok(!semPkce.ok && !semPkce.fatal && /error=invalid_request/.test(semPkce.redirect) && /state=xyz/.test(semPkce.redirect));
    const plain = await o.validarPedido({ ...pedidoBase, code_challenge_method: "plain" });
    assert.ok(!plain.ok && !plain.fatal, "PKCE plain recusado");
    const ok = await o.validarPedido(pedidoBase);
    assert.ok(ok.ok);
    console.log("OK validação do pedido (redirect, PKCE S256, state)");

    // Código + troca
    const destino = new URL(await o.emitirCodigo(ok.pedido, usuario, base));
    assert.equal(destino.origin + destino.pathname, "https://cliente.test/cb");
    assert.equal(destino.searchParams.get("state"), "xyz");
    assert.equal(destino.searchParams.get("iss"), base);
    const code = destino.searchParams.get("code")!;

    await esperarErro(
      () => o.trocarToken({ grant_type: "authorization_code", client_id: reg.client_id, code, code_verifier: "errado".padEnd(43, "x") }, null),
      "invalid_grant"
    );
    // O código ficou queimado pela tentativa errada (uso único): emite outro.
    const ok2 = await o.validarPedido(pedidoBase);
    assert.ok(ok2.ok);
    const code2 = new URL(await o.emitirCodigo(ok2.pedido, usuario, base)).searchParams.get("code")!;
    await esperarErro(
      () => o.trocarToken({ grant_type: "authorization_code", client_id: "xerp_ci_outro", code: code2, code_verifier: verifier }, null),
      "invalid_client"
    );
    const tok = await o.trocarToken(
      { grant_type: "authorization_code", client_id: reg.client_id, code: code2, code_verifier: verifier, redirect_uri: "https://cliente.test/cb" },
      null
    );
    assert.equal(tok.token_type, "Bearer");
    assert.ok(tok.access_token.startsWith("xerp_at_") && tok.refresh_token.startsWith("xerp_rt_"));
    await esperarErro(
      () => o.trocarToken({ grant_type: "authorization_code", client_id: reg.client_id, code: code2, code_verifier: verifier }, null),
      "invalid_grant"
    );
    console.log("OK código: PKCE errado falha, cliente errado falha, reuso falha, troca certa emite tokens");

    // Token no MCP
    const ctx = await resolveTenantFromApiKey(`Bearer ${tok.access_token}`);
    assert.ok(ctx && ctx.usuarioId === admin.id && ctx.scope.empresaId === usuario.empresaId && ctx.chaveId?.startsWith("oauth:"));
    assert.ok(ctx.scope.ambiente, "ambiente fiscal carregado");
    const lista = (await handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "tools/list" }, ctx)) as { result: { tools: Array<{ name: string }> } };
    assert.ok(lista.result.tools.some((t) => t.name === "erp_executar"));
    const consulta = (await handleMcpRequest(
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "erp_consultar", arguments: { caminho: "/api/erp/regras-tributarias" } } },
      ctx
    )) as { result: { content: Array<{ text: string }>; isError: boolean } };
    assert.equal(consulta.result.isError, false, consulta.result.content[0].text);
    console.log("OK token OAuth opera o MCP como o usuário que autorizou");

    // Refresh rotativo
    const novo = await o.trocarToken({ grant_type: "refresh_token", client_id: reg.client_id, refresh_token: tok.refresh_token }, null);
    assert.notEqual(novo.access_token, tok.access_token);
    await esperarErro(
      () => o.trocarToken({ grant_type: "refresh_token", client_id: reg.client_id, refresh_token: tok.refresh_token }, null),
      "invalid_grant"
    );
    assert.equal(await resolveTenantFromApiKey(tok.access_token), null, "access antigo morre na rotação");
    assert.ok(await resolveTenantFromApiKey(novo.access_token));
    console.log("OK refresh rotativo (o antigo deixa de valer)");

    // Revogação
    await o.revogarToken({ client_id: reg.client_id, token: novo.refresh_token }, null);
    assert.equal(await resolveTenantFromApiKey(novo.access_token), null, "revogado não acessa");
    await esperarErro(
      () => o.trocarToken({ grant_type: "refresh_token", client_id: reg.client_id, refresh_token: novo.refresh_token }, null),
      "invalid_grant"
    );
    console.log("OK revogação (RFC 7009)");

    // Cliente confidencial (client_secret_basic)
    const conf = await o.registrarCliente({ redirect_uris: ["https://conf.test/cb"], token_endpoint_auth_method: "client_secret_basic" });
    clientes.push(conf.client_id);
    assert.ok(conf.client_secret);
    const pc = await o.validarPedido({ ...pedidoBase, client_id: conf.client_id, redirect_uri: "https://conf.test/cb" });
    assert.ok(pc.ok);
    const cc = new URL(await o.emitirCodigo(pc.pedido, usuario, base)).searchParams.get("code")!;
    await esperarErro(
      () => o.trocarToken({ grant_type: "authorization_code", client_id: conf.client_id, code: cc, code_verifier: verifier }, null),
      "invalid_client"
    );
    const basic = `Basic ${Buffer.from(`${conf.client_id}:${conf.client_secret}`).toString("base64")}`;
    const pc2 = await o.validarPedido({ ...pedidoBase, client_id: conf.client_id, redirect_uri: "https://conf.test/cb" });
    assert.ok(pc2.ok);
    const cc2 = new URL(await o.emitirCodigo(pc2.pedido, usuario, base)).searchParams.get("code")!;
    const tc = await o.trocarToken({ grant_type: "authorization_code", code: cc2, code_verifier: verifier }, basic);
    assert.ok(tc.access_token);
    console.log("OK cliente confidencial exige client_secret");

    // Usuário desativado: o token existe, mas o MCP recusa operar.
    const restrito = await prisma.usuario.create({
      data: {
        nome: "OAuth Inativo",
        email: `oauth.inativo.${Date.now()}@teste.local`,
        senhaHash: "x",
        status: "ATIVO",
        vinculos: { create: { tenantId: usuario.tenantId, empresaId: usuario.empresaId, perfilId: v.perfilId, ativo: true } }
      }
    });
    usuariosCriados.push(restrito.id);
    const pr = await o.validarPedido(pedidoBase);
    assert.ok(pr.ok);
    const cr = new URL(await o.emitirCodigo(pr.pedido, { ...usuario, usuarioId: restrito.id }, base)).searchParams.get("code")!;
    const tr = await o.trocarToken({ grant_type: "authorization_code", client_id: reg.client_id, code: cr, code_verifier: verifier }, null);
    await prisma.usuario.update({ where: { id: restrito.id }, data: { status: "INATIVO" } });
    const ctxR = await resolveTenantFromApiKey(tr.access_token);
    assert.ok(ctxR);
    const negado = (await handleMcpRequest(
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "erp_consultar", arguments: { caminho: "/api/erp/regras-tributarias" } } },
      ctxR
    )) as { result: { content: Array<{ text: string }>; isError: boolean } };
    assert.equal(negado.result.isError, true);
    assert.match(negado.result.content[0].text, /não tem mais acesso/);
    console.log("OK usuário desativado não opera, mesmo com token válido");
  } finally {
    const ids = (await prisma.oAuthCliente.findMany({ where: { clientId: { in: clientes } }, select: { id: true } })).map((c) => c.id);
    await prisma.oAuthToken.deleteMany({ where: { clienteId: { in: ids } } });
    await prisma.oAuthCodigo.deleteMany({ where: { clienteId: { in: ids } } });
    await prisma.oAuthCliente.deleteMany({ where: { id: { in: ids } } });
    await prisma.usuarioVinculo.deleteMany({ where: { usuarioId: { in: usuariosCriados } } });
    await prisma.usuario.deleteMany({ where: { id: { in: usuariosCriados } } });
    await prisma.$disconnect();
  }
  console.log("OAuth do MCP: todos os testes passaram.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
