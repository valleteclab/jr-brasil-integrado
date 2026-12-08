import { AsyncLocalStorage } from "node:async_hooks";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Sessão do agente MCP durante a execução de uma rota do ERP em nome do usuário dono da
 * chave de API. `getSession()` consulta este contexto ANTES do cookie, então a rota invocada
 * aplica exatamente as mesmas regras (módulos, perfil admin, escopo tenant/empresa) que
 * aplicaria a esse usuário logado no navegador. Fora de `runAsAgent` o contexto é vazio.
 */
const agentSession = new AsyncLocalStorage<SessionUser>();

export function runAsAgent<T>(session: SessionUser, fn: () => Promise<T>): Promise<T> {
  return agentSession.run(session, fn);
}

export function getAgentSession(): SessionUser | undefined {
  return agentSession.getStore();
}
