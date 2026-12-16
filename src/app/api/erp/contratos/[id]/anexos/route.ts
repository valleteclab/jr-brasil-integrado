import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { ANEXO_MAX_BYTES, ContratoError, anexarArquivo } from "@/domains/contratos/contratos-use-cases";

// Anexa um arquivo ao contrato (multipart/form-data): campo "file" (PDF, ou foto PNG/JPEG do
// documento, até 10 MB) e "tipoDocumento" (CONTRATO | ADITIVO | EMPENHO | EDITAL | ATA | OUTRO).
// O tipo é conferido pela assinatura do arquivo; o mesmo arquivo não é anexado duas vezes.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const { scope, usuarioId } = await escopoContratos();
    const tamanho = Number(request.headers.get("content-length") ?? 0);
    if (tamanho > ANEXO_MAX_BYTES + 64 * 1024) throw new ContratoError("Arquivo acima de 10 MB. Comprima o PDF e tente de novo.");
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ContratoError("Selecione o arquivo (PDF).");
    const anexo = await anexarArquivo(
      scope,
      params.id,
      { nome: file.name, buffer: Buffer.from(await file.arrayBuffer()), tipoDocumento: form.get("tipoDocumento") },
      usuarioId
    );
    return NextResponse.json({ anexo });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao anexar o arquivo.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
