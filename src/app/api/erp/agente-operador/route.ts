import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireAdmin, requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ModuloBloqueadoError } from "@/lib/auth/tenant-features";
import {
  AgenteOperadorError,
  assertAgenteOperadorLiberado,
  listarAtividadesAgenteOperador,
  obterConfigAgenteOperador,
  salvarConfigAgenteOperador
} from "@/domains/agente-operador/agente-operador-use-cases";

export const dynamic = "force-dynamic";

// Painel do agente operador: configuração da empresa + atividades recentes (o que o agente lançou,
// o que deixou como pendência, o que falhou e, no modo "só observar", o que faria: tipo OBSERVADO). Filtros
// opcionais: ?tipo=PENDENCIA|OBSERVADO&status=ABERTA&limite=50.
export async function GET(request: Request) {
  try {
    await requireModulo("entradas-fiscais");
    const scope = await getDevelopmentTenantScope();
    await assertAgenteOperadorLiberado(scope);
    const url = new URL(request.url);
    const [config, atividades] = await Promise.all([
      obterConfigAgenteOperador(scope),
      listarAtividadesAgenteOperador(scope, {
        tipo: url.searchParams.get("tipo") || undefined,
        status: url.searchParams.get("status") || undefined,
        limite: Number(url.searchParams.get("limite")) || undefined
      })
    ]);
    return NextResponse.json({ config, ...atividades });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao carregar o agente operador.";
    const status = error instanceof ModuloBloqueadoError ? 403 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}

// Liga/desliga o agente operador e ajusta seus limites (só administrador): ativo, entradaNotas,
// dataEntrada ("EMISSAO" = a nota entra no SPED do mês em que foi emitida; "LANCAMENTO" = do dia em
// que o agente importou), somenteObservar (true = só analisa e mostra o que faria, sem gravar nada; padrão ao ativar),
// valorMaximoAuto (teto por nota para lançar sozinho; null = sem teto), processarDesde (AAAA-MM-DD)
// e whatsappTelefone (recebe o resumo de cada ciclo).
export async function PUT(request: Request) {
  try {
    const session = await requireAdmin();
    const scope = await getDevelopmentTenantScope();
    await assertAgenteOperadorLiberado(scope);
    const body = (await request.json().catch(() => ({}))) as {
      ativo?: unknown;
      entradaNotas?: unknown;
      somenteObservar?: unknown;
      dataEntrada?: unknown;
      valorMaximoAuto?: unknown;
      processarDesde?: unknown;
      whatsappTelefone?: unknown;
    };
    const config = await salvarConfigAgenteOperador(scope, session.usuarioId, {
      ativo: typeof body.ativo === "boolean" ? body.ativo : undefined,
      entradaNotas: typeof body.entradaNotas === "boolean" ? body.entradaNotas : undefined,
      somenteObservar: typeof body.somenteObservar === "boolean" ? body.somenteObservar : undefined,
      dataEntrada: body.dataEntrada === "EMISSAO" || body.dataEntrada === "LANCAMENTO" ? body.dataEntrada : undefined,
      valorMaximoAuto:
        body.valorMaximoAuto === null || body.valorMaximoAuto === ""
          ? null
          : body.valorMaximoAuto === undefined
            ? undefined
            : Number(body.valorMaximoAuto),
      processarDesde: body.processarDesde === null ? null : typeof body.processarDesde === "string" ? body.processarDesde : undefined,
      whatsappTelefone: body.whatsappTelefone === null ? null : typeof body.whatsappTelefone === "string" ? body.whatsappTelefone : undefined
    });
    return NextResponse.json({ config });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao salvar o agente operador.";
    const status = error instanceof AgenteOperadorError ? 400 : error instanceof ModuloBloqueadoError ? 403 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
