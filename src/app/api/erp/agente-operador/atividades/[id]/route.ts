import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { ModuloBloqueadoError } from "@/lib/auth/tenant-features";
import { AgenteOperadorError, assertAgenteOperadorLiberado, confirmarPendencia, desfazerAtividade, encerrarPendencia } from "@/domains/agente-operador/agente-operador-use-cases";

export const dynamic = "force-dynamic";

// Ação sobre uma atividade do agente operador. Body { acao }: "confirmar" autoriza uma pendência de
// entrada e o agente lança a nota como sugerida (produto, finalidade e CFOP de cada item; item sem
// produto vira produto novo, com o preço de venda de `precos` { [númeroDoItem]: valor } ou, sem ele, o da
// margem padrão da empresa; responde outrasLancadas = pendências do mesmo fornecedor que o agente
// lançou em seguida com o que aprendeu); "desfazer" estorna a entrada fiscal que o agente lançou (estoque e contas
// a pagar voltam); "resolver" ou "descartar" encerram uma pendência sem lançar.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await requireModulo("entradas-fiscais");
    const scope = await getDevelopmentTenantScope();
    await assertAgenteOperadorLiberado(scope);
    const body = (await request.json().catch(() => ({}))) as { acao?: unknown; precos?: unknown };
    if (body.acao === "confirmar") {
      const precos: Record<string, number> = {};
      if (body.precos && typeof body.precos === "object") {
        for (const [item, valor] of Object.entries(body.precos as Record<string, unknown>)) {
          const n = Number(valor);
          if (Number.isFinite(n) && n > 0) precos[item] = n;
        }
      }
      const r = await confirmarPendencia(scope, session.usuarioId, params.id, precos);
      return NextResponse.json({ ok: true, outrasLancadas: r.outrasLancadas });
    } else if (body.acao === "desfazer") {
      await desfazerAtividade(scope, session.usuarioId, params.id);
    } else if (body.acao === "resolver" || body.acao === "descartar") {
      await encerrarPendencia(scope, session.usuarioId, params.id, body.acao === "resolver" ? "RESOLVIDA" : "DESCARTADA");
    } else {
      return NextResponse.json({ error: "Ação inválida. Use confirmar, desfazer, resolver ou descartar." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro na ação do agente operador.";
    const status = error instanceof AgenteOperadorError ? 400 : error instanceof ModuloBloqueadoError ? 403 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
