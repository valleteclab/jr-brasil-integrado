import { NextResponse } from "next/server";
import { blockCustomer, CustomerValidationError } from "@/domains/customers/application/customer-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Bloqueia o cliente: muda o status para BLOQUEADO, de qualquer status atual. Sem corpo. Registra auditoria.
// Nao ha rota de desbloqueio: aprovar exige PENDENTE_APROVACAO e o PUT nao altera status.
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("clientes");
    const scope = await getDevelopmentTenantScope();
    const cliente = await blockCustomer(scope, params.id);
    return NextResponse.json({ id: cliente.id, status: cliente.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao bloquear cliente.";
    const status = authErrorStatus(error, error instanceof CustomerValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
