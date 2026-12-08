import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { transferStock } from "@/domains/stock/application/stock-adjust-use-cases";

// Transfere um produto entre dois depósitos da empresa: SAIDA na origem e ENTRADA no destino ao mesmo custo unitário.
// Corpo: produtoId, depositoOrigemId, depositoDestinoId (diferentes), quantidade > 0.
export async function POST(request: Request) {
  try {
    await requireModulo("estoque");
    const scope = await getDevelopmentTenantScope();
    const body = (await request.json()) as {
      produtoId?: string;
      depositoOrigemId?: string;
      depositoDestinoId?: string;
      quantidade?: unknown;
    };

    const { produtoId, depositoOrigemId, depositoDestinoId, quantidade } = body;

    if (!produtoId || typeof produtoId !== "string") {
      return NextResponse.json({ error: "produtoId é obrigatório." }, { status: 400 });
    }
    if (!depositoOrigemId || typeof depositoOrigemId !== "string") {
      return NextResponse.json({ error: "depositoOrigemId é obrigatório." }, { status: 400 });
    }
    if (!depositoDestinoId || typeof depositoDestinoId !== "string") {
      return NextResponse.json({ error: "depositoDestinoId é obrigatório." }, { status: 400 });
    }
    if (!quantidade || isNaN(Number(quantidade)) || Number(quantidade) <= 0) {
      return NextResponse.json({ error: "quantidade deve ser maior que zero." }, { status: 400 });
    }

    const resultado = await transferStock(scope, {
      produtoId,
      depositoOrigemId,
      depositoDestinoId,
      quantidade: Number(quantidade)
    });

    return NextResponse.json(resultado);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao transferir estoque.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}
