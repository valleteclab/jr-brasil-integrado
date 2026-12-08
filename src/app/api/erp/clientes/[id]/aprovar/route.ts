import { NextResponse } from "next/server";
import { approveCustomer, CustomerValidationError } from "@/domains/customers/application/customer-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Aprova o cadastro do cliente: muda o status de PENDENTE_APROVACAO para ATIVO. Sem corpo.
// Falha (400) se o cliente nao estiver pendente de aprovacao. Registra auditoria.
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("clientes");
    const scope = await getDevelopmentTenantScope();
    const cliente = await approveCustomer(scope, params.id);
    return NextResponse.json({ id: cliente.id, status: cliente.status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao aprovar cliente.";
    const status = authErrorStatus(error, error instanceof CustomerValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
