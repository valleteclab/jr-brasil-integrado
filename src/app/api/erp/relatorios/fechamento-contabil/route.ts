import { NextResponse } from "next/server";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { fechamentoContabilCsv, fechamentoContabilReport } from "@/lib/services/fechamento-contabil";

// Exporta o fechamento do mês para a contabilidade em CSV (abre no Excel).
export async function GET(request: Request) {
  try {
    await requireModulo("relatorios");
    const scope = await getDevelopmentTenantScope();
    const url = new URL(request.url);
    const hoje = new Date();
    const ano = Number(url.searchParams.get("ano")) || hoje.getFullYear();
    const mes = Math.min(12, Math.max(1, Number(url.searchParams.get("mes")) || hoje.getMonth() + 1));
    const relatorio = await fechamentoContabilReport(scope, { ano, mes });
    return new NextResponse(fechamentoContabilCsv(relatorio), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fechamento-contabil-${ano}-${String(mes).padStart(2, "0")}.csv"`
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao gerar o fechamento.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 500) });
  }
}
