import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { getFiscalConfig, saveFiscalConfig } from "@/domains/fiscal/application/fiscal-config-use-cases";

// Retorna a configuracao fiscal da empresa (provedor, ambiente, regime, series, proximo numero por modelo,
// modelos habilitados, padroes de NFS-e). Segredos aparecem so como indicadores/ultimos digitos.
export async function GET() {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    return NextResponse.json(await getFiscalConfig(scope));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao carregar configuração fiscal.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Salva a configuracao fiscal da empresa: environment (HOMOLOGACAO/PRODUCAO), regime, series, proximo
// numero de producao, modelos habilitados, CSC da NFC-e e padroes de NFS-e. Envie o objeto completo:
// campos omitidos voltam ao padrao (active omitido desativa). Afeta toda emissao fiscal da empresa.
export async function POST(request: Request) {
  try {
    await requireModulo("fiscal");
    const scope = await getDevelopmentTenantScope();
    const summary = await saveFiscalConfig(scope, await request.json());
    return NextResponse.json(summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao salvar configuração fiscal.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
