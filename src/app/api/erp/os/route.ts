import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { createOrdemServico } from "@/domains/service-order/application/service-order-use-cases";

// Abre uma ordem de servico (status ABERTA, totais zerados). Obrigatorios: clienteId e equipamento.
// Opcionais: placaOuSerial, km, problemaRelatado, previsaoEm, depositoId, observacoes, tecnicoResponsavelId.
// Exige modulo de OS liberado. Retorna { id, numero }.
export async function POST(request: Request) {
  try {
    await requireModulo("os");
    const scope = await getDevelopmentTenantScope();
    const body = await request.json();

    if (!body.clienteId) {
      return NextResponse.json({ error: "Cliente é obrigatório." }, { status: 400 });
    }
    if (!body.equipamento) {
      return NextResponse.json({ error: "Equipamento é obrigatório." }, { status: 400 });
    }

    const os = await createOrdemServico(scope, body);
    return NextResponse.json({ id: os.id, numero: os.numero });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar ordem de serviço.";
    const isValidation = message.includes("obrigatório");
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, isValidation ? 400 : 500) });
  }
}
