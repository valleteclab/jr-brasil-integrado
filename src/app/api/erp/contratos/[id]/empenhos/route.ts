import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { adicionarEmpenho } from "@/domains/contratos/contratos-use-cases";

// Registra nota de empenho do órgão no contrato: numero (ex.: 2026NE000123), data (AAAA-MM-DD),
// valor (anulação de empenho = valor negativo), descricao.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const { scope, usuarioId } = await escopoContratos();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return NextResponse.json({ empenho: await adicionarEmpenho(scope, params.id, body, usuarioId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar o empenho.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
