import { getDevelopmentTenantScope, type TenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ModuloBloqueadoError, assertModuloLiberado } from "@/lib/auth/tenant-features";
import { ContratoError } from "./contratos-use-cases";

/**
 * Guard das rotas de contratos: sessão com o módulo "fiscal" (RBAC) e o módulo Contratos liberado
 * para o cliente pelo dono do SaaS (Tenant.contratosHabilitado).
 */
export async function escopoContratos(): Promise<{ scope: TenantScope; usuarioId: string }> {
  const sessao = await requireModulo("fiscal");
  const scope = await getDevelopmentTenantScope();
  await assertModuloLiberado(scope, "contratosHabilitado");
  return { scope, usuarioId: sessao.usuarioId };
}

/** Status HTTP para erros das rotas de contratos (regra de negócio = 400 ou o informado). */
export function statusErroContrato(error: unknown, negocio = 400): number {
  if (error instanceof ContratoError) return negocio;
  if (error instanceof ModuloBloqueadoError) return 403;
  return authErrorStatus(error, 500);
}
