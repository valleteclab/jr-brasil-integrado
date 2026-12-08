import { NextResponse } from "next/server";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { requireModulo, requireAdmin } from "@/lib/auth/session";
import { authErrorStatus } from "@/lib/auth/http";
import { getAiConfig, saveAiConfig } from "@/domains/ai/openrouter-service";

// Retorna a configuração do assistente de IA (OpenRouter) da empresa: ativo, modelo, voz TTS, observações e final da chave (sem expor a chave).
export async function GET() {
  try {
    await requireModulo("configuracoes");
    const scope = await getDevelopmentTenantScope();
    const config = await getAiConfig(scope);

    return NextResponse.json(config);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível carregar a configuração de IA.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error) });
  }
}

// Salva a configuração de IA (OpenRouter). Corpo: apiKey (obrigatória na 1ª vez; criptografada; vazia mantém), model
// (padrão openai/gpt-4o-mini), enabled (omitido = desativa), notes, voice (voz TTS Kokoro). Restrito a admin.
export async function PUT(request: Request) {
  try {
    // Grava a chave OpenRouter (segredo) — restrito a admin.
    await requireAdmin();
    const body = await request.json() as {
      apiKey?: string;
      model?: string;
      enabled?: boolean;
      notes?: string;
      voice?: string;
    };

    const scope = await getDevelopmentTenantScope();
    const config = await saveAiConfig(scope, {
      apiKey: body.apiKey,
      model: body.model || "openai/gpt-4o-mini",
      enabled: Boolean(body.enabled),
      notes: body.notes,
      voice: body.voice || "pf_dora"
    });

    return NextResponse.json(config);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível salvar a configuração de IA.";
    return NextResponse.json({ error: message }, { status: authErrorStatus(error, 400) });
  }
}
