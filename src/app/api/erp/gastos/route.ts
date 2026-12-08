import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { listGastos } from "@/lib/services/gastos";
import { criarGastoManual } from "@/domains/expenses/application/gasto-use-cases";

export const dynamic = "force-dynamic";

// Lista os gastos (cupons/notas lidos pela IA e lançamentos manuais) dos últimos 90 dias, com itens, categoria,
// valor, origem, status e confiança da IA.
export async function GET() {
  try {
    await requireModulo("gastos");
    return NextResponse.json(await listGastos());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erro ao listar gastos." }, { status: authErrorStatus(error) });
  }
}

// Registra um gasto manual já CONFIRMADO (exige o módulo de gastos liberado para a empresa).
// Corpo: estabelecimento, valorTotal > 0, categoria; opcionais documento, data, formaPagamento, observacoes,
// itens [{ descricao, quantidade, valor }]. Não cria conta a pagar.
export async function POST(request: Request) {
  try {
    await requireModulo("gastos");
    const scope = await getDevelopmentTenantScope();
    const body = await request.json();
    const result = await criarGastoManual(scope, body);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar gasto.";
    const isValidation = message.includes("Informe");
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, isValidation ? 400 : 500) });
  }
}
