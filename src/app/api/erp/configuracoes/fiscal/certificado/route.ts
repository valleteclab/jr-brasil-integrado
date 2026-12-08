import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireAdmin } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { distribuirCertificadoFiscal, CertificateUploadError } from "@/domains/fiscal/application/fiscal-certificate-use-cases";
import { CertificadoNacionalError } from "@/domains/fiscal/application/certificado-use-cases";

// Envia o certificado A1 (multipart: file .pfx + password). Guarda criptografado para emissão direta (SEFAZ/NFS-e Nacional)
// e repassa aos provedores em uso (ACBr, Spedy); substitui o certificado anterior. Restrito a admin; gera auditoria.
export async function POST(request: Request) {
  try {
    // Envia certificado A1 (.pfx) e senha (segredo) — restrito a admin. O upload é distribuído
    // a TODOS os provedores em uso (guarda criptografada p/ SEFAZ/Nacional + repasse à ACBr).
    await requireAdmin();
    const scope = await getDevelopmentTenantScope();
    const form = await request.formData();
    const file = form.get("file");
    const password = String(form.get("password") ?? "");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Selecione o arquivo do certificado (.pfx)." }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await distribuirCertificadoFiscal(scope, { buffer, filename: file.name, password });
    return NextResponse.json({ ok: result.ok, message: result.message, ...result.resumo });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao enviar o certificado.";
    const status = error instanceof CertificateUploadError || error instanceof CertificadoNacionalError ? 400 : authErrorStatus(error);
    return NextResponse.json({ error: message }, { status });
  }
}
