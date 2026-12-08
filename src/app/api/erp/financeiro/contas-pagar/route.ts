import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { createPayable, FinanceValidationError } from "@/domains/finance/application/finance-use-cases";

// Cria uma conta a pagar avulsa (origem MANUAL, status ABERTO). Corpo: descricao, valor > 0, vencimento (AAAA-MM-DD);
// opcionais fornecedorId, classificacaoId, contaBancariaId (conta/cartão previsto), formaPagamento, numeroDocumento, observacoes.
// Não move saldo: isso só ocorre na baixa.
export async function POST(request: Request) {
  try {
    await requireModulo("financeiro");
    const scope = await getDevelopmentTenantScope();
    const body = await request.json() as {
      descricao: string;
      fornecedorId?: string;
      valor: number;
      vencimento: string;
      formaPagamento?: string;
      numeroDocumento?: string;
      observacoes?: string;
      classificacaoId?: string;
      contaBancariaId?: string | null;
    };

    const conta = await createPayable(scope, {
      descricao: body.descricao,
      fornecedorId: body.fornecedorId,
      valor: Number(body.valor),
      // Vencimento é DATA PURA: fixa ao meio-dia UTC para não voltar um dia em fusos negativos.
      vencimento: new Date(`${String(body.vencimento).slice(0, 10)}T12:00:00.000Z`),
      formaPagamento: body.formaPagamento,
      numeroDocumento: body.numeroDocumento,
      observacoes: body.observacoes,
      classificacaoId: body.classificacaoId || undefined,
      contaBancariaId: body.contaBancariaId || null
    });

    return NextResponse.json({ id: conta.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar conta a pagar.";
    const status = authErrorStatus(error, error instanceof FinanceValidationError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
