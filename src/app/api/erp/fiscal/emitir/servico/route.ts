import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { emitServiceInvoiceAvulsa, StandaloneEmissionError } from "@/domains/fiscal/application/standalone-emission-use-cases";

// Emite NFS-e avulsa (Sistema Nacional/Prefeitura) sem ordem de servico. Corpo: receiver, servicos[]
// (descricao, valor, codigo LC 116), aliquotaIss, deducoes, retencoes, obra, substituicao, retryNotaId,
// contratoId (contrato/licitação ao qual a nota é faturada; ver /api/erp/contratos).
// Autorizada e irreversivel; em substituicao marca a NFS-e original como SUBSTITUIDA.
export async function POST(request: Request) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const nota = await emitServiceInvoiceAvulsa(scope, await request.json());
    return NextResponse.json({ id: nota.id, status: nota.status, numero: nota.numero, numeroNfse: nota.numeroNfse, chaveAcesso: nota.chaveAcesso, motivo: nota.motivo });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao emitir a NFS-e.";
    const status = authErrorStatus(error, error instanceof StandaloneEmissionError ? 400 : 500);
    return NextResponse.json({ error: message }, { status });
  }
}
