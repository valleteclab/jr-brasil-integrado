import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { registrarMovimentoCaixa, CaixaError } from "@/domains/cashier/application/cashier-use-cases";

// Lança sangria (retirada) ou suprimento (reforço de troco) em dinheiro no caixa aberto.
// Corpo: tipo SANGRIA|SUPRIMENTO, valor > 0, descricao (motivo, mín. 3 caracteres).
// Sangria não pode exceder o dinheiro esperado na gaveta; bloqueia lançamento duplicado em sequência.
export async function POST(request: Request) {
  try {
    const sessao = await requireModulo("caixa");
    const scope = await getDevelopmentTenantScope();
    const body = (await request.json()) as { tipo?: "SUPRIMENTO" | "SANGRIA"; valor?: number; descricao?: string };
    if (body.tipo !== "SUPRIMENTO" && body.tipo !== "SANGRIA") {
      return NextResponse.json({ error: "Tipo de movimento inválido." }, { status: 400 });
    }
    const mov = await registrarMovimentoCaixa(scope, { tipo: body.tipo, valor: body.valor ?? 0, descricao: body.descricao, usuarioId: sessao.usuarioId });
    return NextResponse.json({ id: mov.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar o movimento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof CaixaError ? 400 : 500) });
  }
}
