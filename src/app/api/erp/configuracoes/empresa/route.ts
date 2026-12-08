import { NextResponse } from "next/server";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { getCompanySettings, saveCompanySettings, CompanySettingsError } from "@/lib/services/company-settings";

// Retorna os dados cadastrais da empresa atual: razão social, CNPJ, IE/IM, regime tributário, tipo de negócio, segmento,
// endereço, contato e regras comerciais (venda sem estoque, desconto sem autorização, margens padrão).
export async function GET() {
  try {
    const session = await requireModulo("configuracoes");
    if (!session.scope) throw new CompanySettingsError("Sessão sem empresa selecionada.");

    const settings = await getCompanySettings(session.scope);
    return NextResponse.json(settings);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível carregar os dados da empresa.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Salva os dados da empresa. Substitui tudo: campos omitidos ficam vazios/false, então envie o objeto completo (como o GET retorna).
// Obrigatórios: razaoSocial, cnpj válido e único no cliente. Também atualiza regime e código IBGE na config fiscal. Gera auditoria.
export async function PUT(request: Request) {
  try {
    const session = await requireModulo("configuracoes");
    if (!session.scope) throw new CompanySettingsError("Sessão sem empresa selecionada.");

    const settings = await saveCompanySettings(session.scope, await request.json(), session.usuarioId);
    return NextResponse.json(settings);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível salvar os dados da empresa.";
    const status = error instanceof CompanySettingsError ? 400 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
