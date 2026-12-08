import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { prisma } from "@/lib/db/prisma";

// Lista os aplicativos conectados por OAuth (claude.ai, ChatGPT…) nesta empresa: quem
// autorizou, quando e último uso. Nunca expõe tokens (só existem hashes).
export async function GET() {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const conexoes = await prisma.oAuthToken.findMany({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, revogadoEm: null, refreshExpiraEm: { gt: new Date() } },
      orderBy: { criadoEm: "desc" },
      select: {
        id: true,
        criadoEm: true,
        ultimoUsoEm: true,
        cliente: { select: { nome: true } },
        usuario: { select: { nome: true } }
      }
    });
    return NextResponse.json({ conexoes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao listar aplicativos conectados.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}
