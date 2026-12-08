import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { secretLastChars } from "@/lib/security/secret-crypto";
import type { AgentRole } from "@/domains/agent/types";
import { ACCESS_PREFIX, resolverAccessToken } from "@/mcp/oauth";

const KEY_PREFIX = "jrb_agent_";

/** Hash determinístico da chave para lookup (a chave em si nunca é persistida). */
function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export type AgentApiContext = {
  scope: TenantScope;
  role: AgentRole;
  /** Id da chave, ou `oauth:<id>` da autorização OAuth (auditoria das operações via MCP). */
  chaveId: string;
  /** Usuário dono da chave; sem ele, só as ferramentas curadas ficam disponíveis. */
  usuarioId: string | null;
};

/**
 * Gera uma nova chave de API para uma empresa. Retorna a chave em claro UMA vez
 * (não é recuperável depois — guardamos só o hash e os últimos caracteres).
 */
export async function createAgentApiKey(
  scope: TenantScope,
  input: { nome: string; role?: AgentRole; usuarioId?: string | null }
) {
  const key = `${KEY_PREFIX}${randomBytes(24).toString("hex")}`;
  const registro = await prisma.chaveApiAgente.create({
    data: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      nome: input.nome.trim() || "Chave do agente",
      role: input.role ?? "GESTOR",
      usuarioId: input.usuarioId ?? null,
      hashChave: hashKey(key),
      chaveFinal: secretLastChars(key, 6)
    }
  });
  // `key` só existe aqui — exibir/copiar agora; depois fica indisponível.
  return { id: registro.id, nome: registro.nome, role: registro.role, chave: key, chaveFinal: registro.chaveFinal };
}

async function ambienteDaEmpresa(empresaId: string) {
  const configFiscal = await prisma.configuracaoFiscal.findUnique({ where: { empresaId }, select: { ambiente: true } });
  return configFiscal?.ambiente ?? "HOMOLOGACAO";
}

/**
 * Resolve a credencial do MCP (Bearer/env) para tenant+empresa+papel. Aceita a chave de API
 * (`jrb_agent_…`) e o access token OAuth (`xerp_at_…`, emitido no consentimento do usuário).
 * Null se inválida, expirada ou revogada.
 */
export async function resolveTenantFromApiKey(rawKey: string | null | undefined): Promise<AgentApiContext | null> {
  const key = (rawKey ?? "").trim().replace(/^Bearer\s+/i, "");

  if (key.startsWith(ACCESS_PREFIX)) {
    const token = await resolverAccessToken(key);
    if (!token) return null;
    // Token OAuth = o próprio usuário que autorizou: sistema completo, com as permissões dele
    // (revalidadas a cada chamada em resolveSessionForUser).
    return {
      scope: { tenantId: token.tenantId, empresaId: token.empresaId, ambiente: await ambienteDaEmpresa(token.empresaId) },
      role: "GESTOR",
      chaveId: `oauth:${token.id}`,
      usuarioId: token.usuarioId
    };
  }

  if (!key.startsWith(KEY_PREFIX)) return null;

  const registro = await prisma.chaveApiAgente.findUnique({ where: { hashChave: hashKey(key) } });
  if (!registro || !registro.ativo) return null;

  // Marca uso (não bloqueia a resposta se falhar).
  prisma.chaveApiAgente
    .update({ where: { id: registro.id }, data: { ultimoUsoEm: new Date() } })
    .catch(() => undefined);

  return {
    scope: {
      tenantId: registro.tenantId,
      empresaId: registro.empresaId,
      // Ambiente fiscal vigente (HOMOLOGACAO/PRODUCAO): as consultas filtram por ele, como no
      // chat web, WhatsApp e Telegram. Sem isso, empresa em produção via listas vazias no MCP.
      ambiente: await ambienteDaEmpresa(registro.empresaId)
    },
    role: registro.role as AgentRole,
    chaveId: registro.id,
    usuarioId: registro.usuarioId
  };
}
