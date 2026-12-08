import { NextResponse } from "next/server";
import { createMaquinaCartao, listMaquinasCartao } from "@/domains/finance/application/payment-config-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Lista as máquinas de cartão (maquininhas) da empresa, ativas e inativas, com taxas de débito/crédito/parcelado e prazos de repasse.
export async function GET() {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const maquinas = await listMaquinasCartao(scope);
    return NextResponse.json({ maquinas });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível listar as máquinas de cartão.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Cadastra máquina de cartão. Corpo: nome (obrigatório), adquirente, contaBancariaId (conta de repasse), taxaDebito, taxaCredito,
// taxaCreditoParcelado (%), prazoDebitoDias (padrão 1), prazoCreditoDias (padrão 30), ativo. Gera auditoria.
export async function POST(request: Request) {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const maquina = await createMaquinaCartao(scope, await request.json());
    return NextResponse.json({ id: maquina.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível cadastrar a máquina de cartão.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
