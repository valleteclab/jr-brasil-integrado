import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { isAdminPerfil } from "@/lib/auth/modules";
import { prisma } from "@/lib/db/prisma";

// Desconecta um aplicativo OAuth: revoga access e refresh na hora. Administrador revoga
// qualquer conexão da empresa; os demais usuários, só as que eles mesmos autorizaram.
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const conexao = await prisma.oAuthToken.findFirst({
      where: { id: params.id, tenantId: scope.tenantId, empresaId: scope.empresaId },
      select: { id: true, usuarioId: true, revogadoEm: true, cliente: { select: { nome: true } } }
    });
    if (!conexao) return NextResponse.json({ error: "Conexão não encontrada." }, { status: 404 });
    if (!isAdminPerfil(session.perfilNome) && conexao.usuarioId !== session.usuarioId) {
      return NextResponse.json({ error: "Só administradores desconectam aplicativos de outros usuários." }, { status: 403 });
    }
    if (!conexao.revogadoEm) {
      await prisma.$transaction([
        prisma.oAuthToken.update({ where: { id: conexao.id }, data: { revogadoEm: new Date() } }),
        prisma.auditoria.create({
          data: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            usuarioId: session.usuarioId,
            entidade: "OAuthToken",
            entidadeId: conexao.id,
            acao: "OAUTH_REVOGAR",
            payload: { aplicativo: conexao.cliente.nome }
          }
        })
      ]);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao desconectar aplicativo.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}
