/**
 * Contingência SVC da NF-e (modelo 55) — quando a autorizadora da UF está fora do ar.
 *
 * Caso real: a SEFAZ-BA ficou fora do ar a partir de 11–12/12/2026 e a Valleteclab não conseguia
 * emitir ("connect ECONNREFUSED 200.187.29.23:443"). A SEFAZ-BA ativou a contingência na SVC-RS.
 *
 * A regra que torna o reenvio SEGURO: só se vai para a SVC quando a falha aconteceu ANTES de a nota
 * sair daqui — conexão recusada, servidor não encontrado, rede inalcançável. Aí a SEFAZ da UF não
 * recebeu nada e o mesmo número pode ser autorizado na SVC. Se a conexão abriu e a resposta é que
 * demorou, a UF PODE ter autorizado a nota; reenviar pela SVC geraria duas autorizações do mesmo
 * número (chaves diferentes, porque o tpEmis entra na chave) — esse caso NÃO vai para a SVC.
 */

/** Códigos de erro do Node que significam "não conseguiu nem conectar". */
const FALHAS_ANTES_DO_ENVIO = new Set(["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ENETUNREACH", "EAI_AGAIN"]);

/** A falha ocorreu antes de qualquer byte da nota chegar à SEFAZ? */
export function falhouAntesDoEnvio(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; syscall?: unknown };
  const code = typeof e.code === "string" ? e.code : "";
  if (FALHAS_ANTES_DO_ENVIO.has(code)) return true;
  // ETIMEDOUT só conta se foi no CONNECT (o TCP nem fechou o aperto de mão). Tempo esgotado
  // esperando a resposta é outro caso: a nota pode ter sido recebida.
  return code === "ETIMEDOUT" && e.syscall === "connect";
}

/** Data/hora no formato do leiaute (AAAA-MM-DDThh:mm:ss-03:00), no fuso de Brasília. */
export function dataHoraBrasilia(agora: Date = new Date()): string {
  const b = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${b.getUTCFullYear()}-${p(b.getUTCMonth() + 1)}-${p(b.getUTCDate())}` +
    `T${p(b.getUTCHours())}:${p(b.getUTCMinutes())}:${p(b.getUTCSeconds())}-03:00`
  );
}

/** Justificativa de entrada em contingência (xJust: 15 a 256 caracteres, sem acento problemático). */
export function justificativaContingencia(uf: string, nomeSvc: string): string {
  return `SEFAZ ${uf.toUpperCase()} indisponivel - autorizador recusou a conexao. Emissao em contingencia ${nomeSvc}.`;
}

/** tpEmis gravado na chave (posição 35): 6 = SVC-AN, 7 = SVC-RS. */
export function tpEmisDaChave(chave: string): string {
  const c = (chave ?? "").replace(/\D/g, "");
  return c.length === 44 ? c.charAt(34) : "";
}

export function chaveEmitidaEmSvc(chave: string): boolean {
  const t = tpEmisDaChave(chave);
  return t === "6" || t === "7";
}
