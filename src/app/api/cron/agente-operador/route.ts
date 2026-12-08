import { NextResponse } from "next/server";
import { runAgenteOperadorCron } from "@/domains/agente-operador/agente-operador-use-cases";

// Ciclo do agente operador para todas as empresas com o agente ligado. Disparado pelo crontab da
// VPS logo depois do /api/cron/distribuicao (que baixa os XML). Sem sessão: protegido por
// CRON_SECRET no header `x-cron-secret` ou na query `?secret=`.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function autorizado(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("x-cron-secret")?.trim();
  const query = new URL(request.url).searchParams.get("secret")?.trim();
  return header === secret || query === secret;
}

async function handle(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const result = await runAgenteOperadorCron();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha no ciclo do agente operador.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
