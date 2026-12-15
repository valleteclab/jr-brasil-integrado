import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { emitProductInvoiceAvulsa, StandaloneEmissionError } from "@/domains/fiscal/application/standalone-emission-use-cases";

// Emite NF-e ou NFC-e avulsa na SEFAZ (sem pedido de venda). Corpo: modelo, receiver (clienteId ou dados),
// itens, finalidade, chaveReferenciada (devolucao), retryNotaId, baixarEstoque, contratoId (contrato/licitacao
// ao qual a nota e faturada; ver /api/erp/contratos). Nota autorizada e
// irreversivel (so cancelando); com baixarEstoque, baixa estoque (ou da entrada em devolucao).
export async function POST(request: Request) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const nota = await emitProductInvoiceAvulsa(scope, await request.json());
    return NextResponse.json({ id: nota.id, status: nota.status, numero: nota.numero, chaveAcesso: nota.chaveAcesso, motivo: nota.motivo });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao emitir a nota fiscal de produto.";
    const status = authErrorStatus(error, error instanceof StandaloneEmissionError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
