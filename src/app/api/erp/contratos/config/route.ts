import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { lerConfigContratos, salvarConfigContratos } from "@/domains/contratos/contratos-avisos";

// Configuração do módulo Contratos da empresa: whatsappTelefone que recebe o aviso de vencimento
// (vazio = só o sino do ERP).
export async function GET() {
  try {
    const { scope } = await escopoContratos();
    return NextResponse.json({ config: await lerConfigContratos(scope) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao ler a configuração.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}

// Salva o WhatsApp do aviso de vencimento: { whatsappTelefone: "71999998888" } (vazio desliga).
export async function PUT(request: Request) {
  try {
    const { scope } = await escopoContratos();
    const body = (await request.json().catch(() => ({}))) as { whatsappTelefone?: unknown };
    return NextResponse.json({ config: await salvarConfigContratos(scope, body) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao salvar a configuração.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
