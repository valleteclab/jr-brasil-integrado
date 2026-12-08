import { NextResponse } from "next/server";
import { createRegraFinalidade, listRegrasFinalidade } from "@/domains/fiscal/application/finalidade-regra-use-cases";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";

// Lista as regras De/Para de finalidade de entrada (da empresa e globais do tenant), ativas primeiro e por prioridade.
// Usadas para classificar itens de NF-e de entrada (REVENDA, USO_CONSUMO, IMOBILIZADO...).
export async function GET() {
  try {
    await requireModulo("regras-finalidade");
    const scope = await getDevelopmentTenantScope();
    const rules = await listRegrasFinalidade(scope);

    return NextResponse.json({ rules });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível listar as regras de finalidade.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Cria regra De/Para que define a finalidade de itens na importacao de NF-e de entrada. Obrigatorios: nome, finalidade
// (REVENDA, USO_CONSUMO, IMOBILIZADO...) e ao menos um criterio: ncm (prefixo), cfopOrigem ou fornecedorId.
// Opcionais: prioridade (100), ativo, vigenciaInicio, vigenciaFim. Recusa duplicada ativa.
export async function POST(request: Request) {
  try {
    await requireModulo("regras-finalidade");
    const scope = await getDevelopmentTenantScope();
    const rule = await createRegraFinalidade(scope, await request.json());

    return NextResponse.json({ id: rule.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível cadastrar a regra de finalidade.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
