import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import type { ModuloKey } from "@/lib/auth/modules";
import { TODOS_MODULOS, isAdminPerfil } from "@/lib/auth/modules";
import { SESSION_COOKIE } from "@/lib/auth/cookie";
import { getAgentSession } from "@/lib/auth/agent-context";

export { SESSION_COOKIE };
const SESSION_DAYS = 7;

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type SessionUser = {
  usuarioId: string;
  nome: string;
  email: string;
  /** Escopo do cliente. Nulo para o dono da plataforma (conta sem vínculo a cliente). */
  scope: TenantScope | null;
  perfilNome: string;
  modulos: ModuloKey[];
  /** Dono do SaaS: acesso ao painel da plataforma (/admin), acima do tenant. */
  plataformaAdmin: boolean;
};

/**
 * Cria a sessão no banco e grava o cookie httpOnly. Use só em route handler/action.
 * `scope` nulo cria uma sessão sem cliente — usada pelo dono da plataforma.
 */
export async function createSession(
  userId: string,
  scope: TenantScope | null,
  userAgent?: string | null
): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiraEm = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.sessao.create({
    data: {
      usuarioId: userId,
      tenantId: scope?.tenantId ?? null,
      empresaId: scope?.empresaId ?? null,
      tokenHash: tokenHash(token),
      expiraEm,
      userAgent: userAgent?.slice(0, 200) ?? null
    }
  });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Sempre Secure: o cookie de sessão nunca trafega em HTTP puro. Em dev local (HTTP), o
    // navegador aceita Secure em localhost, então não atrapalha o desenvolvimento.
    secure: true,
    // Strict: o cookie não acompanha requisições cross-site, fechando CSRF nas ações de POST.
    sameSite: "strict",
    path: "/",
    expires: expiraEm
  });
}

/** Encerra a sessão atual (remove do banco e limpa o cookie). */
export async function destroySession(): Promise<void> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.sessao.deleteMany({ where: { tokenHash: tokenHash(token) } }).catch(() => undefined);
  }
  cookies().set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/**
 * Resolve o usuário autenticado a partir do cookie de sessão: valida token,
 * expiração e status do usuário, e carrega o perfil + módulos permitidos.
 * Retorna null quando não há sessão válida.
 */
export async function getSession(): Promise<SessionUser | null> {
  // Execução via MCP (chave de API vinculada a um usuário): a sessão já foi resolvida e
  // validada por resolveSessionForUser no início da chamada.
  const agente = getAgentSession();
  if (agente) return agente;

  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: tokenHash(token) },
    include: { usuario: true }
  });
  if (!sessao || sessao.expiraEm < new Date() || sessao.usuario.status !== "ATIVO") return null;

  const plataformaAdmin = sessao.usuario.plataformaAdmin;

  // Sessão do dono da plataforma: conta sem vínculo a cliente (escopo nulo). Só vale
  // para quem é plataformaAdmin; serve apenas para o painel /admin (sem módulos de ERP).
  if (!sessao.tenantId || !sessao.empresaId) {
    if (!plataformaAdmin) return null;
    return {
      usuarioId: sessao.usuarioId,
      nome: sessao.usuario.nome,
      email: sessao.usuario.email,
      scope: null,
      perfilNome: "PLATAFORMA",
      modulos: [],
      plataformaAdmin: true
    };
  }

  return buildTenantSession(
    { id: sessao.usuarioId, nome: sessao.usuario.nome, email: sessao.usuario.email, plataformaAdmin },
    sessao.tenantId,
    sessao.empresaId
  );
}

/**
 * Sessão de um usuário numa empresa: aplica o bloqueio do cliente (tenant inativo /
 * empresa não ATIVA, exceto para o dono da plataforma), exige vínculo ativo e carrega
 * perfil + módulos. Compartilhado pelo login por cookie e pelo MCP.
 */
async function buildTenantSession(
  usuario: { id: string; nome: string; email: string; plataformaAdmin: boolean },
  tenantId: string,
  empresaId: string
): Promise<SessionUser | null> {
  // Enforcement de bloqueio do cliente (dono do SaaS): se o tenant estiver inativo
  // ou a empresa não estiver ATIVA, a sessão é negada. O dono da plataforma passa,
  // para nunca se trancar para fora ao bloquear o próprio tenant.
  if (!usuario.plataformaAdmin) {
    const [tenant, empresa] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { ativo: true } }),
      prisma.empresa.findUnique({ where: { id: empresaId }, select: { status: true } })
    ]);
    if (!tenant?.ativo) return null;
    if (!empresa || empresa.status !== "ATIVA") return null;
  }

  // Vínculo ativo do usuário nesta empresa (define o perfil/permissões).
  const vinculo = await prisma.usuarioVinculo.findFirst({
    where: { usuarioId: usuario.id, tenantId, empresaId, ativo: true },
    include: { perfil: { include: { permissoes: true } } }
  });
  if (!vinculo) return null;

  // Perfis administrativos (SUPER_ADMIN/COMPANY_ADMIN/TENANT_ADMIN) têm acesso total,
  // independentemente das permissões gravadas. Demais perfis: a existência de uma
  // Permissao{modulo, acao:"acessar"} concede o módulo.
  const modulos = isAdminPerfil(vinculo.perfil.nome)
    ? [...TODOS_MODULOS]
    : (vinculo.perfil.permissoes
        .filter((p) => p.acao === "acessar")
        .map((p) => p.modulo as ModuloKey));

  return {
    usuarioId: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    scope: { tenantId, empresaId },
    perfilNome: vinculo.perfil.nome,
    modulos,
    plataformaAdmin: usuario.plataformaAdmin
  };
}

/**
 * Sessão usada pelo MCP: a do usuário dono da chave de API, na empresa da chave, com as
 * MESMAS validações do login (usuário ATIVO, cliente não bloqueado, vínculo ativo). Nunca
 * carrega o acesso de dono da plataforma (`plataformaAdmin: false`), nem para o próprio
 * dono: o MCP opera o ERP da empresa, não o painel /admin. Null se o acesso não vale mais.
 */
export async function resolveSessionForUser(
  usuarioId: string,
  scope: { tenantId: string; empresaId: string }
): Promise<SessionUser | null> {
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true, nome: true, email: true, status: true }
  });
  if (!usuario || usuario.status !== "ATIVO") return null;
  return buildTenantSession({ ...usuario, plataformaAdmin: false }, scope.tenantId, scope.empresaId);
}

/** Escopo (tenant/empresa) do usuário autenticado. Lança se não houver sessão/cliente. */
export async function getSessionScope(): Promise<TenantScope> {
  const session = await getSession();
  if (!session) throw new SessionError("Sessão expirada ou inexistente. Faça login.");
  if (!session.scope) throw new SessionError("Sessão sem cliente selecionado.");
  // Carrega o ambiente fiscal vigente da empresa para que as listagens isolem
  // homologação × produção. Sem ConfiguracaoFiscal, assume HOMOLOGACAO.
  const config = await prisma.configuracaoFiscal.findUnique({
    where: { empresaId: session.scope.empresaId },
    select: { ambiente: true }
  });
  return { ...session.scope, ambiente: config?.ambiente ?? "HOMOLOGACAO" };
}

export class SessionError extends Error {}

/** Exige acesso a um módulo; lança SessionError (sem sessão) ou ForbiddenError. */
export async function requireModulo(modulo: ModuloKey): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new SessionError("Sessão expirada ou inexistente. Faça login.");
  if (!session.modulos.includes(modulo)) {
    throw new ForbiddenError(`Sem permissão para o módulo: ${modulo}.`);
  }
  return session;
}

export class ForbiddenError extends Error {}

/**
 * Exige que o usuário autenticado tenha perfil ADMIN do cliente (SUPER_ADMIN/COMPANY_ADMIN/
 * TENANT_ADMIN). Usado para ações sensíveis como EXCLUIR registros. Gate de servidor — a UI só
 * esconde o botão, mas a permissão real é validada aqui.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new SessionError("Sessão expirada ou inexistente. Faça login.");
  if (!isAdminPerfil(session.perfilNome)) {
    throw new ForbiddenError("Ação restrita a administradores.");
  }
  return session;
}

/**
 * Exige que o usuário autenticado seja dono da plataforma (super admin global do
 * SaaS). Usado para proteger o painel /admin e suas APIs. Lança SessionError (sem
 * sessão) ou ForbiddenError (logado, mas sem acesso de plataforma).
 */
export async function requirePlatformAdmin(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new SessionError("Sessão expirada ou inexistente. Faça login.");
  if (!session.plataformaAdmin) {
    throw new ForbiddenError("Acesso restrito ao dono da plataforma.");
  }
  return session;
}
