import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ContratoError, detalheContrato, salvarContrato, type SalvarContratoInput } from "@/domains/contratos/contratos-use-cases";

type Ctx = { params: { id: string } };

// Detalhe do contrato: indicadores (saldo, empenhado, faturado, recebido, vencimento), aditivos,
// empenhos, todas as notas vinculadas (com valor recebido de cada uma) e "sugestoes": notas
// autorizadas do mesmo cliente/CNPJ ainda sem contrato, para vincular. Somente leitura.
export async function GET(_request: Request, { params }: Ctx) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    return NextResponse.json({ contrato: await detalheContrato(scope, params.id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao carregar o contrato.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 404 : 500) });
  }
}

// Atualiza o contrato (mesmos campos do cadastro; envie o cadastro completo). ativo=false encerra o
// contrato (sai dos alertas de vencimento).
export async function PUT(request: Request, { params }: Ctx) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json().catch(() => ({}))) as SalvarContratoInput;
    const contrato = await salvarContrato(scope, { ...body, id: params.id }, session?.usuarioId);
    return NextResponse.json({ contrato });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao salvar o contrato.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof ContratoError ? 400 : 500) });
  }
}
