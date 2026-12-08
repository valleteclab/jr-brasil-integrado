import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db/prisma";

/**
 * Servidor de autorização OAuth 2.1 do MCP (spec MCP Authorization 2025-06-18):
 * - descoberta: RFC 9728 (protected resource) + RFC 8414 (authorization server);
 * - registro dinâmico de cliente: RFC 7591 (o claude.ai e o ChatGPT usam);
 * - authorization code + PKCE S256 obrigatório; refresh token rotativo;
 * - consentimento na tela /oauth/autorizar, sobre o login normal do ERP.
 *
 * O token emitido opera como o USUÁRIO que autorizou, na EMPRESA da sessão dele no momento
 * do consentimento — com as mesmas permissões que ele tem na tela (ver erp-ops.ts). Só
 * guardamos hashes de código/tokens/segredo.
 */

export const ACCESS_PREFIX = "xerp_at_";
const REFRESH_PREFIX = "xerp_rt_";
const CODE_PREFIX = "xerp_ac_";
const SECRET_PREFIX = "xerp_cs_";

const ACCESS_TTL_MS = 60 * 60 * 1000; // 1 h
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias
const CODE_TTL_MS = 10 * 60 * 1000; // 10 min

export const ESCOPO = "erp";

function hash(v: string): string {
  return createHash("sha256").update(v).digest("hex");
}
function gerar(prefixo: string): string {
  return `${prefixo}${randomBytes(32).toString("hex")}`;
}
function base64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Erro OAuth no formato RFC 6749 (error + error_description). */
export class OAuthErro extends Error {
  constructor(
    public readonly codigo: string,
    descricao: string,
    public readonly status = 400
  ) {
    super(descricao);
  }
  toJSON() {
    return { error: this.codigo, error_description: this.message };
  }
}

/* ----------------------------------------------------------------------------------- */
/* URLs e metadados                                                                     */
/* ----------------------------------------------------------------------------------- */

/**
 * URL pública do ERP (issuer do OAuth e endereço do recurso MCP). Segue o padrão do projeto:
 * ERP_BASE (definido no stack de produção) → APP_URL → NEXT_PUBLIC_APP_URL; sem nenhuma,
 * deriva do request (x-forwarded-proto/host do proxy), o que serve para dev e testes.
 */
export function urlBase(request: Request): string {
  for (const v of [process.env.ERP_BASE, process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    const env = (v ?? "").trim().replace(/\/+$/, "");
    if (/^https?:\/\/[^/]+$/i.test(env)) return env;
  }
  const h = request.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? new URL(request.url).host;
  const proto = h.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

export function urlRecursoMcp(base: string): string {
  return `${base}/api/mcp/http`;
}

/** RFC 9728 — metadados do recurso protegido (o endpoint MCP). */
export function metadadosRecurso(base: string) {
  return {
    resource: urlRecursoMcp(base),
    authorization_servers: [base],
    scopes_supported: [ESCOPO],
    bearer_methods_supported: ["header"],
    resource_name: "XERP",
    resource_documentation: `${base}/manual`
  };
}

/** RFC 8414 — metadados do servidor de autorização. */
export function metadadosServidor(base: string) {
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/autorizar`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/registrar`,
    revocation_endpoint: `${base}/api/oauth/revogar`,
    scopes_supported: [ESCOPO],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    code_challenge_methods_supported: ["S256"]
  };
}

/** Header WWW-Authenticate do 401 do MCP: aponta o cliente para a descoberta. */
export function wwwAuthenticate(base: string, erro?: string): string {
  const partes = [`resource_metadata="${base}/.well-known/oauth-protected-resource"`, `scope="${ESCOPO}"`];
  if (erro) partes.unshift(`error="${erro}"`);
  return `Bearer ${partes.join(", ")}`;
}

/** CORS aberto para descoberta/token/registro (sem cookies; clientes MCP de navegador). */
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, mcp-protocol-version",
  "access-control-expose-headers": "www-authenticate",
  "access-control-max-age": "86400"
};

/* ----------------------------------------------------------------------------------- */
/* Registro dinâmico de cliente (RFC 7591)                                              */
/* ----------------------------------------------------------------------------------- */

function redirectValido(uri: string): boolean {
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  // http só em loopback (clientes locais: Claude Desktop, Inspector, CLIs).
  return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
}

export async function registrarCliente(corpo: Record<string, unknown>) {
  const uris = corpo.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10) {
    throw new OAuthErro("invalid_redirect_uri", "Informe de 1 a 10 redirect_uris.");
  }
  const redirectUris = uris.map(String);
  const invalida = redirectUris.find((u) => u.length > 500 || !redirectValido(u));
  if (invalida) {
    throw new OAuthErro("invalid_redirect_uri", `redirect_uri não permitida (use https, ou http só em localhost): ${invalida.slice(0, 120)}`);
  }
  const metodo = String(corpo.token_endpoint_auth_method ?? "none");
  if (!["none", "client_secret_post", "client_secret_basic"].includes(metodo)) {
    throw new OAuthErro("invalid_client_metadata", "token_endpoint_auth_method não suportado.");
  }
  const grants = Array.isArray(corpo.grant_types) ? corpo.grant_types.map(String) : ["authorization_code", "refresh_token"];
  if (grants.some((g) => !["authorization_code", "refresh_token"].includes(g))) {
    throw new OAuthErro("invalid_client_metadata", "Só authorization_code e refresh_token são suportados.");
  }
  const nome = String(corpo.client_name ?? "Cliente MCP").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 100) || "Cliente MCP";
  const clientId = `xerp_ci_${randomBytes(16).toString("hex")}`;
  const secret = metodo === "none" ? null : gerar(SECRET_PREFIX);

  await prisma.oAuthCliente.create({
    data: { clientId, secretHash: secret ? hash(secret) : null, nome, redirectUris }
  });
  // Faxina: o registro é aberto (exigência do claude.ai/ChatGPT); clientes que ninguém
  // autorizou em 7 dias são descartados para a tabela não crescer com registros órfãos.
  await prisma.oAuthCliente
    .deleteMany({ where: { criadoEm: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, tokens: { none: {} } } })
    .catch(() => undefined);

  return {
    client_id: clientId,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: nome,
    redirect_uris: redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: metodo,
    scope: ESCOPO
  };
}

/* ----------------------------------------------------------------------------------- */
/* Autorização                                                                           */
/* ----------------------------------------------------------------------------------- */

export type PedidoAutorizacao = {
  clienteId: string;
  clientId: string;
  clienteNome: string;
  redirectUri: string;
  codeChallenge: string;
  state?: string;
  recurso?: string;
  escopo: string;
};

/**
 * Valida os parâmetros de /oauth/autorizar. Erros de client_id/redirect_uri NÃO podem
 * redirecionar (RFC 6749 §4.1.2.1) — vêm como `fatal`; os demais voltam ao cliente.
 */
export async function validarPedido(
  p: Record<string, string | undefined>
): Promise<{ ok: true; pedido: PedidoAutorizacao } | { ok: false; fatal: true; mensagem: string } | { ok: false; fatal: false; redirect: string }> {
  const cliente = p.client_id ? await prisma.oAuthCliente.findUnique({ where: { clientId: p.client_id } }) : null;
  if (!cliente) return { ok: false, fatal: true, mensagem: "Aplicativo não registrado (client_id inválido)." };

  const redirectUri = p.redirect_uri ?? (cliente.redirectUris.length === 1 ? cliente.redirectUris[0] : "");
  if (!redirectUri || !cliente.redirectUris.includes(redirectUri)) {
    return { ok: false, fatal: true, mensagem: "Endereço de retorno (redirect_uri) não registrado para este aplicativo." };
  }

  const voltar = (error: string, descricao: string) => {
    const u = new URL(redirectUri);
    u.searchParams.set("error", error);
    u.searchParams.set("error_description", descricao);
    if (p.state) u.searchParams.set("state", p.state);
    return { ok: false as const, fatal: false as const, redirect: u.toString() };
  };

  if (p.response_type !== "code") return voltar("unsupported_response_type", "Use response_type=code.");
  if (!p.code_challenge || p.code_challenge_method !== "S256") {
    return voltar("invalid_request", "PKCE obrigatório: envie code_challenge com code_challenge_method=S256.");
  }
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(p.code_challenge)) return voltar("invalid_request", "code_challenge inválido.");
  const escopos = (p.scope ?? ESCOPO).split(/\s+/).filter(Boolean);
  if (escopos.some((e) => e !== ESCOPO)) return voltar("invalid_scope", `Escopo suportado: ${ESCOPO}.`);

  return {
    ok: true,
    pedido: {
      clienteId: cliente.id,
      clientId: cliente.clientId,
      clienteNome: cliente.nome,
      redirectUri,
      codeChallenge: p.code_challenge,
      state: p.state,
      recurso: p.resource,
      escopo: ESCOPO
    }
  };
}

/** Emite o código de autorização (após o consentimento) e devolve a URL de retorno. */
export async function emitirCodigo(
  pedido: PedidoAutorizacao,
  usuario: { usuarioId: string; tenantId: string; empresaId: string },
  issuer: string
): Promise<string> {
  const codigo = gerar(CODE_PREFIX);
  // Faxina: códigos vencidos há mais de 1 dia não servem nem para auditoria.
  await prisma.oAuthCodigo
    .deleteMany({ where: { expiraEm: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } })
    .catch(() => undefined);
  await prisma.oAuthCodigo.create({
    data: {
      codigoHash: hash(codigo),
      clienteId: pedido.clienteId,
      tenantId: usuario.tenantId,
      empresaId: usuario.empresaId,
      usuarioId: usuario.usuarioId,
      redirectUri: pedido.redirectUri,
      codeChallenge: pedido.codeChallenge,
      recurso: pedido.recurso ?? null,
      expiraEm: new Date(Date.now() + CODE_TTL_MS)
    }
  });
  const u = new URL(pedido.redirectUri);
  u.searchParams.set("code", codigo);
  if (pedido.state) u.searchParams.set("state", pedido.state);
  u.searchParams.set("iss", issuer); // RFC 9207
  return u.toString();
}

export function urlNegada(pedido: PedidoAutorizacao): string {
  const u = new URL(pedido.redirectUri);
  u.searchParams.set("error", "access_denied");
  u.searchParams.set("error_description", "O usuário negou o acesso.");
  if (pedido.state) u.searchParams.set("state", pedido.state);
  return u.toString();
}

/* ----------------------------------------------------------------------------------- */
/* Token                                                                                 */
/* ----------------------------------------------------------------------------------- */

/** Autentica o cliente no token/revogação: Basic, client_secret_post ou público (só client_id). */
async function autenticarCliente(params: Record<string, string>, authorization: string | null) {
  let clientId = params.client_id;
  let secret = params.client_secret;
  if (authorization?.toLowerCase().startsWith("basic ")) {
    const [id, sec] = Buffer.from(authorization.slice(6).trim(), "base64").toString("utf8").split(":");
    clientId = decodeURIComponent(id ?? "");
    secret = decodeURIComponent(sec ?? "");
  }
  if (!clientId) throw new OAuthErro("invalid_client", "client_id ausente.", 401);
  const cliente = await prisma.oAuthCliente.findUnique({ where: { clientId } });
  if (!cliente) throw new OAuthErro("invalid_client", "Cliente desconhecido.", 401);
  if (cliente.secretHash && (!secret || !iguais(hash(secret), cliente.secretHash))) {
    throw new OAuthErro("invalid_client", "client_secret inválido.", 401);
  }
  return cliente;
}

function novoPar() {
  const access = gerar(ACCESS_PREFIX);
  const refresh = gerar(REFRESH_PREFIX);
  const agora = Date.now();
  return {
    access,
    refresh,
    dados: {
      accessHash: hash(access),
      accessExpiraEm: new Date(agora + ACCESS_TTL_MS),
      refreshHash: hash(refresh),
      refreshExpiraEm: new Date(agora + REFRESH_TTL_MS)
    }
  };
}

function respostaToken(par: { access: string; refresh: string }) {
  return {
    access_token: par.access,
    token_type: "Bearer",
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    refresh_token: par.refresh,
    scope: ESCOPO
  };
}

/** Endpoint de token: authorization_code (com PKCE) e refresh_token (rotativo). */
export async function trocarToken(params: Record<string, string>, authorization: string | null) {
  const cliente = await autenticarCliente(params, authorization);

  if (params.grant_type === "authorization_code") {
    if (!params.code || !params.code_verifier) {
      throw new OAuthErro("invalid_request", "code e code_verifier são obrigatórios.");
    }
    const codigo = await prisma.oAuthCodigo.findUnique({ where: { codigoHash: hash(params.code) } });
    if (!codigo || codigo.clienteId !== cliente.id) throw new OAuthErro("invalid_grant", "Código inválido.");
    // Uso único: marca antes de validar o resto (reuso de código = falha sempre).
    const marcado = await prisma.oAuthCodigo.updateMany({
      where: { id: codigo.id, usadoEm: null },
      data: { usadoEm: new Date() }
    });
    if (marcado.count === 0) throw new OAuthErro("invalid_grant", "Código já utilizado.");
    if (codigo.expiraEm < new Date()) throw new OAuthErro("invalid_grant", "Código expirado.");
    if (params.redirect_uri && params.redirect_uri !== codigo.redirectUri) {
      throw new OAuthErro("invalid_grant", "redirect_uri diferente do usado na autorização.");
    }
    const desafio = base64url(createHash("sha256").update(params.code_verifier).digest());
    if (!iguais(desafio, codigo.codeChallenge)) throw new OAuthErro("invalid_grant", "code_verifier não confere (PKCE).");

    const par = novoPar();
    await prisma.oAuthToken.create({
      data: {
        clienteId: cliente.id,
        tenantId: codigo.tenantId,
        empresaId: codigo.empresaId,
        usuarioId: codigo.usuarioId,
        ...par.dados
      }
    });
    return respostaToken(par);
  }

  if (params.grant_type === "refresh_token") {
    if (!params.refresh_token) throw new OAuthErro("invalid_request", "refresh_token obrigatório.");
    const token = await prisma.oAuthToken.findUnique({ where: { refreshHash: hash(params.refresh_token) } });
    if (!token || token.clienteId !== cliente.id || token.revogadoEm || token.refreshExpiraEm < new Date()) {
      throw new OAuthErro("invalid_grant", "refresh_token inválido, expirado ou revogado.");
    }
    const par = novoPar();
    // Rotação: o refresh antigo deixa de valer (o where pelo hash antigo evita corrida).
    const r = await prisma.oAuthToken.updateMany({ where: { id: token.id, refreshHash: token.refreshHash }, data: par.dados });
    if (r.count === 0) throw new OAuthErro("invalid_grant", "refresh_token já utilizado.");
    return respostaToken(par);
  }

  throw new OAuthErro("unsupported_grant_type", "Use authorization_code ou refresh_token.");
}

/** RFC 7009 — revoga a autorização inteira a partir do access ou do refresh token. */
export async function revogarToken(params: Record<string, string>, authorization: string | null): Promise<void> {
  const cliente = await autenticarCliente(params, authorization);
  const t = params.token ?? "";
  const h = hash(t);
  await prisma.oAuthToken.updateMany({
    where: { clienteId: cliente.id, revogadoEm: null, OR: [{ accessHash: h }, { refreshHash: h }] },
    data: { revogadoEm: new Date() }
  });
}

/** Resolve um access token do MCP. Null se inválido, expirado ou revogado. */
export async function resolverAccessToken(token: string) {
  const registro = await prisma.oAuthToken.findUnique({ where: { accessHash: hash(token) } });
  if (!registro || registro.revogadoEm || registro.accessExpiraEm < new Date()) return null;
  prisma.oAuthToken.update({ where: { id: registro.id }, data: { ultimoUsoEm: new Date() } }).catch(() => undefined);
  return registro;
}

/** Lê o corpo de token/revogação: form-urlencoded (padrão OAuth) ou JSON. */
export async function lerParametros(request: Request): Promise<Record<string, string>> {
  const tipo = request.headers.get("content-type") ?? "";
  if (tipo.includes("application/json")) {
    const j = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).map(([k, v]) => [k, String(v ?? "")]));
  }
  const texto = await request.text();
  return Object.fromEntries(new URLSearchParams(texto));
}
