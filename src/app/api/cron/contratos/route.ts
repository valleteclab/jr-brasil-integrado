import { NextResponse } from "next/server";
import { rodarAvisosContratos } from "@/domains/contratos/contratos-avisos";

// Aviso de vencimento dos contratos (sino + WhatsApp). Também roda dentro do /api/cron/distribuicao,
// então não precisa de agendamento próprio; esta rota serve para disparo manual/teste.
// Protegido pelo CRON_SECRET (header x-cron-secret ou ?secret=). Repetir não duplica aviso.
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = request.headers.get("x-cron-secret")?.trim();
  const query = new URL(request.url).searchParams.get("secret")?.trim();
  if (!secret || (header !== secret && query !== secret)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await rodarAvisosContratos()) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha." }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
