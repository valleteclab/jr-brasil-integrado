import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { receberPagamentoEEmitir, CaixaError, type PagamentoDetalhado } from "@/domains/cashier/application/cashier-use-cases";

// Recebe uma pré-venda AGUARDANDO_PAGAMENTO no caixa aberto: baixa o estoque, registra pagamentos/caixa, credita Pix na conta,
// gera recebível de cartão e emite NFC-e/NF-e na SEFAZ. Corpo: pedidoId, modelo NFCE|NFE, pagamentos[].
// BOLETO cria parcelas a receber e registra boletos no banco; autorizarLimite exige módulo financeiro. Desfazer = cancelar a venda.
export async function POST(request: Request) {
  try {
    await requireModulo("caixa");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json()) as {
      pedidoId?: string;
      modelo?: "NFE" | "NFCE";
      pagamentos?: PagamentoDetalhado[];
      retiradaExpedicao?: boolean;
      emitirFiscal?: boolean;
      boletoOpcoes?: { contaBancariaId?: string | null; parcelas?: number | null; primeiroVencimento?: string | null; datas?: string[] | null; valores?: number[] | null } | null;
      autorizarLimite?: boolean;
    };
    if (!body.pedidoId) return NextResponse.json({ error: "Pré-venda não informada." }, { status: 400 });
    // Só o perfil FINANCEIRO autoriza venda a prazo acima do limite.
    const podeFinanceiro = Boolean(session?.modulos.includes("financeiro"));
    const result = await receberPagamentoEEmitir(scope, {
      pedidoId: body.pedidoId,
      modelo: body.modelo === "NFE" ? "NFE" : "NFCE",
      pagamentos: body.pagamentos ?? [],
      retiradaExpedicao: body.retiradaExpedicao,
      emitirFiscal: body.emitirFiscal,
      boletoOpcoes: body.boletoOpcoes ?? null,
      autorizarLimite: body.autorizarLimite === true && podeFinanceiro
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao receber o pagamento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, error instanceof CaixaError ? 400 : 500) });
  }
}
