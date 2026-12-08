import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { getSession, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { pdvCheckout, type PdvCheckoutInput } from "@/domains/sales/application/pdv-use-cases";

// Finaliza venda do PDV (exige caixa aberto): produtos[] viram pedido com baixa de estoque e NFC-e/NF-e
// (ou recibo se emitirFiscal=false); servicos[] emitem NFS-e; pagamentos[] entram no caixa; CREDIARIO/BOLETO
// geram contas a receber (e boletos). Desconto acima do limite exige senhaAdmin; autorizarLimite so vale p/ modulo financeiro.
export async function POST(request: Request) {
  try {
    await requireModulo("vendas");
    const scope = await getDevelopmentTenantScope();
    const session = await getSession();
    const body = (await request.json()) as PdvCheckoutInput;
    // Só o perfil FINANCEIRO autoriza venda a prazo acima do limite.
    const podeFinanceiro = Boolean(session?.modulos.includes("financeiro"));
    const result = await pdvCheckout(scope, { ...body, autorizarLimite: body.autorizarLimite === true && podeFinanceiro });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível finalizar a venda.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
