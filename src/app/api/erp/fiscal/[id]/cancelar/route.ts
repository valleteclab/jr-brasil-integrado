import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { cancelNotaFiscal } from "@/domains/fiscal/application/fiscal-emission-use-cases";

// Cancela na SEFAZ/Prefeitura uma NF-e, NFC-e ou NFS-e autorizada (prazo: NF-e 24h, NFC-e 30min; NFS-e
// conforme municipio). Corpo: justificativa (min. 15 caracteres). Irreversivel; cancela GNRE pendente e,
// se a nota veio de pedido de venda, estorna a venda (estoque e contas a receber).
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const body = (await request.json()) as { justificativa?: string };
    const result = await cancelNotaFiscal(scope, params.id, body.justificativa ?? "");
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao cancelar nota fiscal.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
