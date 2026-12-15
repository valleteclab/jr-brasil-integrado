import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { baixarAnexo } from "@/domains/contratos/contratos-use-cases";

// Baixa (ou abre no navegador) um anexo do contrato. ?download=1 força o download.
export async function GET(request: Request, { params }: { params: { id: string; anexoId: string } }) {
  try {
    const { scope } = await escopoContratos();
    const anexo = await baixarAnexo(scope, params.id, params.anexoId);
    const download = new URL(request.url).searchParams.get("download") === "1";
    const nome = encodeURIComponent(anexo.nome);
    return new NextResponse(new Uint8Array(anexo.conteudo), {
      headers: {
        "Content-Type": anexo.mimeType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${nome}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao baixar o anexo.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error, 404) });
  }
}
