import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { adicionarAditivo } from "@/domains/contratos/contratos-use-cases";

// Registra termo aditivo no contrato: numero, tipo (PRAZO | VALOR | PRAZO_VALOR | SUPRESSAO | REAJUSTE |
// APOSTILAMENTO | OUTRO), dataAssinatura (AAAA-MM-DD), valor (acréscimo; supressão vira negativo),
// novaVigenciaFim (obrigatória em aditivo de prazo), descricao.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const { scope, usuarioId } = await escopoContratos();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ aditivo: await adicionarAditivo(scope, params.id, body, usuarioId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar o aditivo.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
