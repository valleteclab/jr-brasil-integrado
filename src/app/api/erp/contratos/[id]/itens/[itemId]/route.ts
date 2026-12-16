import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { ContratoError, excluirItemContrato } from "@/domains/contratos/contratos-use-cases";

// Exclui um aditivo (?tipo=aditivo), empenho (?tipo=empenho) ou anexo (?tipo=anexo) lançado por engano no contrato.
export async function DELETE(request: Request, { params }: { params: { id: string; itemId: string } }) {
  try {
    const { scope, usuarioId } = await escopoContratos();
    const tipo = new URL(request.url).searchParams.get("tipo");
    if (tipo !== "aditivo" && tipo !== "empenho" && tipo !== "anexo") throw new ContratoError("Informe tipo=aditivo, tipo=empenho ou tipo=anexo.");
    await excluirItemContrato(scope, params.id, tipo, params.itemId, usuarioId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao excluir.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
