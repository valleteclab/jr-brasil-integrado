import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { notificar } from "@/domains/comunicacao/application/comunicacao-use-cases";
import { getWhatsappRuntime, sendWhatsappText } from "@/lib/whatsapp/whatsapp-service";
import { ContratoError } from "./contratos-use-cases";

/**
 * AVISO DE VENCIMENTO dos contratos — sino do ERP (quem tem o módulo fiscal) e, se configurado,
 * WhatsApp da empresa.
 *
 * Cada contrato avisa UMA vez por marco: o prazo de aviso do contrato (padrão 60 dias), 30, 15 e 7
 * dias antes, no dia do vencimento (0) e depois de vencido (-1). O marco avisado fica gravado no
 * contrato, então rodar de hora em hora (junto do cron da distribuição) não repete aviso; um
 * aditivo de prazo que empurra o vencimento zera o marco e os avisos recomeçam.
 */

const DIA_MS = 86_400_000;
const MARCOS_FIXOS = [30, 15, 7, 0];

/** Marcos de aviso de um contrato, do maior para o menor (o prazo de aviso entra como primeiro). */
export function marcosDoContrato(avisoDiasAntes: number): number[] {
  return [...new Set([avisoDiasAntes, ...MARCOS_FIXOS.filter((m) => m < avisoDiasAntes)])].sort((a, b) => b - a);
}

/**
 * Marco em que o contrato está hoje: -1 vencido; senão o menor marco >= dias para vencer; null se
 * ainda não entrou no prazo de aviso.
 */
export function marcoAtual(diasParaVencer: number, avisoDiasAntes: number): number | null {
  if (diasParaVencer < 0) return -1;
  const marcos = marcosDoContrato(avisoDiasAntes).filter((m) => diasParaVencer <= m);
  return marcos.length ? Math.min(...marcos) : null;
}

/** Decide se avisa: só quando o contrato chegou a um marco MENOR que o último avisado. */
export function deveAvisar(marco: number | null, ultimoAvisado: number | null): boolean {
  if (marco === null) return false;
  return ultimoAvisado === null || marco < ultimoAvisado;
}

/** "Hoje" no fuso do Brasil (as datas do contrato são gravadas ao meio-dia UTC). */
function hojeBrasil(agora: Date): number {
  const local = new Date(agora.getTime() - 3 * 3_600_000);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

const dataBr = (d: Date) => d.toISOString().slice(0, 10).split("-").reverse().join("/");

export type AvisoContrato = { contratoId: string; numero: string; contratante: string | null; vence: Date; dias: number; marco: number };

function textoAviso(a: AvisoContrato): string {
  const quem = a.contratante ? ` (${a.contratante})` : "";
  if (a.dias < 0) return `Contrato ${a.numero}${quem} venceu em ${dataBr(a.vence)}, há ${-a.dias} dia(s).`;
  if (a.dias === 0) return `Contrato ${a.numero}${quem} vence HOJE (${dataBr(a.vence)}).`;
  return `Contrato ${a.numero}${quem} vence em ${a.dias} dia(s), em ${dataBr(a.vence)}.`;
}

/** Avisos de UMA empresa: calcula, notifica (sino + WhatsApp) e grava o marco avisado. */
export async function avisarVencimentosEmpresa(scope: TenantScope, agora: Date = new Date()): Promise<AvisoContrato[]> {
  const hoje = hojeBrasil(agora);
  const contratos = await prisma.obraContrato.findMany({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, ativo: true },
    select: {
      id: true,
      numero: true,
      contratante: true,
      vigenciaFim: true,
      avisoDiasAntes: true,
      avisoVencimentoMarco: true,
      cliente: { select: { razaoSocial: true } },
      aditivos: { where: { novaVigenciaFim: { not: null } }, select: { novaVigenciaFim: true } }
    }
  });

  const avisos: AvisoContrato[] = [];
  for (const c of contratos) {
    const fim = [c.vigenciaFim, ...c.aditivos.map((a) => a.novaVigenciaFim)]
      .filter((d): d is Date => Boolean(d))
      .reduce<Date | null>((max, d) => (!max || d > max ? d : max), null);
    if (!fim) continue;
    const dias = Math.round((Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth(), fim.getUTCDate()) - hoje) / DIA_MS);
    const marco = marcoAtual(dias, c.avisoDiasAntes);

    if (marco === null) {
      // Prorrogado para fora do prazo de aviso: libera os avisos para o novo vencimento.
      if (c.avisoVencimentoMarco !== null) {
        await prisma.obraContrato.updateMany({ where: { id: c.id, tenantId: scope.tenantId, empresaId: scope.empresaId }, data: { avisoVencimentoMarco: null } });
      }
      continue;
    }
    // Um aditivo que afastou o vencimento (marco atual maior que o avisado) recomeça do marco atual.
    const ultimo = c.avisoVencimentoMarco !== null && marco > c.avisoVencimentoMarco ? null : c.avisoVencimentoMarco;
    if (!deveAvisar(marco, ultimo)) continue;
    avisos.push({ contratoId: c.id, numero: c.numero, contratante: c.contratante ?? c.cliente?.razaoSocial ?? null, vence: fim, dias, marco });
  }
  if (!avisos.length) return [];

  avisos.sort((a, b) => a.dias - b.dias);
  const vencidos = avisos.filter((a) => a.dias < 0).length;
  const titulo =
    avisos.length === 1
      ? textoAviso(avisos[0])
      : `${avisos.length} contratos precisam de atenção${vencidos ? ` (${vencidos} vencido(s))` : ""}`;
  await notificar(scope, {
    setor: "fiscal",
    tipo: "CONTRATO_VENCIMENTO",
    titulo: titulo.slice(0, 200),
    mensagem: avisos.slice(0, 6).map(textoAviso).join(" · ").slice(0, 1000),
    link: "/erp/contratos"
  }).catch(() => 0);

  const cfg = await prisma.contratosConfig.findFirst({ where: { tenantId: scope.tenantId, empresaId: scope.empresaId }, select: { whatsappTelefone: true } });
  if (cfg?.whatsappTelefone) {
    const linhas = [
      `📜 *Contratos* — aviso de vencimento`,
      ...avisos.slice(0, 15).map((a) => `${a.dias < 0 ? "🔴" : a.dias <= 15 ? "🟠" : "🟡"} ${textoAviso(a)}`),
      avisos.length > 15 ? `… e mais ${avisos.length - 15}.` : "",
      "Para prorrogar, registre o aditivo de prazo em ERP → Contratos / licitações."
    ].filter(Boolean);
    const runtime = await getWhatsappRuntime(scope).catch(() => null);
    await sendWhatsappText(runtime, cfg.whatsappTelefone, linhas.join("\n")).catch(() => undefined);
  }

  const agoraGravado = new Date();
  for (const a of avisos) {
    await prisma.obraContrato.updateMany({
      where: { id: a.contratoId, tenantId: scope.tenantId, empresaId: scope.empresaId },
      data: { avisoVencimentoMarco: a.marco, avisoVencimentoEm: agoraGravado }
    });
  }
  return avisos;
}

/** Cron: todas as empresas dos clientes com o módulo Contratos liberado. */
export async function rodarAvisosContratos(agora: Date = new Date()): Promise<{ empresas: number; avisos: number; erros: number }> {
  const empresas = await prisma.empresa.findMany({
    where: { tenant: { contratosHabilitado: true }, obrasContratos: { some: { ativo: true } } },
    select: { id: true, tenantId: true }
  });
  let avisos = 0;
  let erros = 0;
  for (const e of empresas) {
    try {
      avisos += (await avisarVencimentosEmpresa({ tenantId: e.tenantId, empresaId: e.id }, agora)).length;
    } catch (error) {
      erros++;
      console.error("[contratos/avisos] empresa", e.id, error instanceof Error ? error.message : error);
    }
  }
  return { empresas: empresas.length, avisos, erros };
}

// ─── Configuração (WhatsApp do aviso) ─────────────────────────────────────────────────────────

export async function lerConfigContratos(scope: TenantScope): Promise<{ whatsappTelefone: string | null }> {
  const cfg = await prisma.contratosConfig.findFirst({ where: { tenantId: scope.tenantId, empresaId: scope.empresaId }, select: { whatsappTelefone: true } });
  return { whatsappTelefone: cfg?.whatsappTelefone ?? null };
}

export async function salvarConfigContratos(scope: TenantScope, input: { whatsappTelefone?: unknown }): Promise<{ whatsappTelefone: string | null }> {
  const telefone = typeof input.whatsappTelefone === "string" ? input.whatsappTelefone.replace(/\D/g, "") : "";
  if (telefone && (telefone.length < 10 || telefone.length > 13)) throw new ContratoError("WhatsApp inválido: informe DDD + número.");
  const dados = { tenantId: scope.tenantId, empresaId: scope.empresaId, whatsappTelefone: telefone || null };
  const existente = await prisma.contratosConfig.findFirst({ where: { tenantId: scope.tenantId, empresaId: scope.empresaId }, select: { id: true } });
  if (existente) await prisma.contratosConfig.update({ where: { id: existente.id }, data: { whatsappTelefone: dados.whatsappTelefone } });
  else await prisma.contratosConfig.create({ data: dados });
  return { whatsappTelefone: dados.whatsappTelefone };
}
