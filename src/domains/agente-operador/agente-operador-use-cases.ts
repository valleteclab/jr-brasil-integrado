import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { createAuditLog } from "@/lib/audit/audit-service";
import { publishRealtime } from "@/lib/realtime/broker";
import { notificar } from "@/domains/comunicacao/application/comunicacao-use-cases";
import { getWhatsappRuntime, sendWhatsappText } from "@/lib/whatsapp/whatsapp-service";
import { importDistributedNfeFromStoredXml } from "@/lib/services/nfe-distribution";
import { processFiscalEntry, reverseFiscalEntry } from "@/domains/products/application/fiscal-entry-use-cases";
import { ModuloBloqueadoError } from "@/lib/auth/tenant-features";
import { avaliarEntradaParaLancamento, moeda } from "./entrada-notas-regras";

/**
 * AGENTE OPERADOR — faz sozinho as rotinas que um usuário faria à mão e COMUNICA o que fez
 * (painel do ERP + sino de notificações + WhatsApp opcional). Não pede permissão a cada passo:
 * só age com alta confiança; o resto vira PENDÊNCIA explicada para uma pessoa resolver.
 *
 * Rotina atual: ENTRADA_NOTAS — pega as NF-e recebidas pela distribuição DF-e (XML completo já
 * baixado pelo cron de distribuição), importa como entrada fiscal e, se todos os critérios de
 * `avaliarEntradaParaLancamento` passarem, lança (estoque + contas a pagar). Tudo é auditado e
 * pode ser desfeito pelo painel (estorno da entrada).
 */

export const ROTINA_ENTRADA_NOTAS = "ENTRADA_NOTAS";
const LIMITE_NOTAS_POR_CICLO = 20;
const DIAS_RETROATIVOS_PADRAO = 7;

export class AgenteOperadorError extends Error {}

/**
 * O agente é um MÓDULO liberado por cliente pelo dono do SaaS (Tenant.agenteOperadorHabilitado,
 * painel /admin). Diferente das outras flags, aqui a leitura é fail-CLOSED: um agente que age
 * sozinho não pode rodar por causa de uma falha de leitura.
 */
export async function agenteOperadorLiberado(tenantId: string): Promise<boolean> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { agenteOperadorHabilitado: true } });
  return tenant?.agenteOperadorHabilitado === true;
}

export async function assertAgenteOperadorLiberado(scope: TenantScope): Promise<void> {
  if (!(await agenteOperadorLiberado(scope.tenantId))) throw new ModuloBloqueadoError("agenteOperadorHabilitado");
}

export type AgenteOperadorConfigDto = {
  ativo: boolean;
  entradaNotas: boolean;
  valorMaximoAuto: number | null;
  processarDesde: string | null;
  whatsappTelefone: string | null;
  ultimaExecucaoEm: string | null;
  ultimoResultado: string | null;
};

function configDto(cfg: {
  ativo: boolean;
  entradaNotas: boolean;
  valorMaximoAuto: Prisma.Decimal | null;
  processarDesde: Date | null;
  whatsappTelefone: string | null;
  ultimaExecucaoEm: Date | null;
  ultimoResultado: string | null;
} | null): AgenteOperadorConfigDto {
  return {
    ativo: cfg?.ativo ?? false,
    entradaNotas: cfg?.entradaNotas ?? true,
    valorMaximoAuto: cfg?.valorMaximoAuto != null ? Number(cfg.valorMaximoAuto) : null,
    processarDesde: cfg?.processarDesde?.toISOString() ?? null,
    whatsappTelefone: cfg?.whatsappTelefone ?? null,
    ultimaExecucaoEm: cfg?.ultimaExecucaoEm?.toISOString() ?? null,
    ultimoResultado: cfg?.ultimoResultado ?? null
  };
}

export async function obterConfigAgenteOperador(scope: TenantScope): Promise<AgenteOperadorConfigDto> {
  const cfg = await prisma.agenteOperadorConfig.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId }
  });
  return configDto(cfg);
}

export type SalvarConfigInput = {
  ativo?: boolean;
  entradaNotas?: boolean;
  valorMaximoAuto?: number | null;
  processarDesde?: string | null;
  whatsappTelefone?: string | null;
};

export async function salvarConfigAgenteOperador(
  scope: TenantScope,
  usuarioId: string,
  input: SalvarConfigInput
): Promise<AgenteOperadorConfigDto> {
  if (input.valorMaximoAuto != null && !(Number(input.valorMaximoAuto) >= 0)) {
    throw new AgenteOperadorError("Teto por nota inválido.");
  }
  let processarDesde: Date | null | undefined;
  if (input.processarDesde !== undefined) {
    processarDesde = input.processarDesde ? new Date(`${input.processarDesde.slice(0, 10)}T00:00:00.000Z`) : null;
    if (processarDesde && Number.isNaN(processarDesde.getTime())) throw new AgenteOperadorError("Data inicial inválida.");
  }
  const telefone = input.whatsappTelefone === undefined
    ? undefined
    : (input.whatsappTelefone ?? "").replace(/\D/g, "") || null;
  if (telefone && telefone.length < 10) throw new AgenteOperadorError("Telefone do WhatsApp inválido (inclua DDD).");

  const atual = await prisma.agenteOperadorConfig.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId }
  });
  if (!atual) {
    const existeOutroTenant = await prisma.agenteOperadorConfig.findUnique({ where: { empresaId: scope.empresaId } });
    if (existeOutroTenant) throw new AgenteOperadorError("Configuração do agente pertence a outro tenant.");
  }
  // Ao ligar pela primeira vez sem data: começa uma semana para trás, para não lançar o histórico
  // inteiro que a distribuição baixou (notas antigas podem já ter sido tratadas fora do sistema).
  const ligando = input.ativo === true && !atual?.ativo;
  const desdePadrao = ligando && !atual?.processarDesde && processarDesde === undefined
    ? new Date(Date.now() - DIAS_RETROATIVOS_PADRAO * 24 * 60 * 60 * 1000)
    : undefined;

  const data = {
    ativo: input.ativo,
    entradaNotas: input.entradaNotas,
    valorMaximoAuto: input.valorMaximoAuto === undefined ? undefined : input.valorMaximoAuto,
    processarDesde: processarDesde !== undefined ? processarDesde : desdePadrao,
    whatsappTelefone: telefone,
    atualizadoPorId: usuarioId
  };

  const salvo = await prisma.$transaction(async (tx) => {
    const cfg = atual
      ? await tx.agenteOperadorConfig.update({ where: { id: atual.id }, data })
      : await tx.agenteOperadorConfig.create({
          data: { ...data, ativo: data.ativo ?? false, tenantId: scope.tenantId, empresaId: scope.empresaId }
        });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "AgenteOperadorConfig",
      entidadeId: cfg.id,
      acao: "AGENTE_OPERADOR_CONFIG",
      payload: JSON.parse(JSON.stringify(configDto(cfg)))
    });
    return cfg;
  });
  return configDto(salvo);
}

// ─── Atividades ─────────────────────────────────────────────────────────────────

export type AtividadeDto = {
  id: string;
  rotina: string;
  tipo: string;
  status: string;
  titulo: string;
  mensagem: string;
  link: string | null;
  entidade: string | null;
  entidadeId: string | null;
  valor: number | null;
  motivos: string[];
  criadoEm: string;
  resolvidoEm: string | null;
};

export async function listarAtividadesAgenteOperador(
  scope: TenantScope,
  filtro: { tipo?: string; status?: string; limite?: number } = {}
): Promise<{ itens: AtividadeDto[]; pendenciasAbertas: number }> {
  const limite = Math.min(Math.max(Number(filtro.limite) || 50, 1), 200);
  const [itens, pendenciasAbertas] = await Promise.all([
    prisma.agenteOperadorAtividade.findMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        ...(filtro.tipo ? { tipo: filtro.tipo } : {}),
        ...(filtro.status ? { status: filtro.status } : {})
      },
      orderBy: { atualizadoEm: "desc" },
      take: limite
    }),
    prisma.agenteOperadorAtividade.count({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, tipo: "PENDENCIA", status: "ABERTA" }
    })
  ]);
  return {
    pendenciasAbertas,
    itens: itens.map((a) => {
      const detalhes = (a.detalhes ?? {}) as { motivos?: unknown };
      return {
        id: a.id,
        rotina: a.rotina,
        tipo: a.tipo,
        status: a.status,
        titulo: a.titulo,
        mensagem: a.mensagem,
        link: a.link,
        entidade: a.entidade,
        entidadeId: a.entidadeId,
        valor: a.valor != null ? Number(a.valor) : null,
        motivos: Array.isArray(detalhes.motivos) ? detalhes.motivos.map(String) : [],
        criadoEm: a.criadoEm.toISOString(),
        resolvidoEm: a.resolvidoEm?.toISOString() ?? null
      };
    })
  };
}

type RegistroAtividade = {
  rotina: string;
  tipo: "EXECUTADO" | "PENDENCIA" | "ERRO" | "DESFEITO";
  chave: string;
  titulo: string;
  mensagem: string;
  entidade?: string;
  entidadeId?: string;
  link?: string;
  valor?: number;
  detalhes?: Prisma.InputJsonValue;
};

/** Grava (ou atualiza, pela chave) uma atividade. Retorna se é NOVA — só as novas são comunicadas. */
async function registrarAtividade(scope: TenantScope, r: RegistroAtividade): Promise<boolean> {
  const existente = await prisma.agenteOperadorAtividade.findUnique({
    where: { empresaId_chave: { empresaId: scope.empresaId, chave: r.chave } },
    select: { id: true, tenantId: true }
  });
  if (existente && existente.tenantId !== scope.tenantId) return false;
  const dados = {
    rotina: r.rotina,
    tipo: r.tipo,
    status: r.tipo === "PENDENCIA" ? "ABERTA" : "CONCLUIDA",
    titulo: r.titulo,
    mensagem: r.mensagem,
    entidade: r.entidade ?? null,
    entidadeId: r.entidadeId ?? null,
    link: r.link ?? null,
    valor: r.valor ?? null,
    detalhes: r.detalhes ?? undefined
  };
  if (existente) {
    await prisma.agenteOperadorAtividade.update({ where: { id: existente.id }, data: dados });
    return false;
  }
  await prisma.agenteOperadorAtividade.create({
    data: { ...dados, tenantId: scope.tenantId, empresaId: scope.empresaId, chave: r.chave }
  });
  return true;
}

/** Fecha uma pendência (resolvida por alguém ou descartada). Escopo tenant+empresa obrigatório. */
export async function encerrarPendencia(
  scope: TenantScope,
  usuarioId: string,
  atividadeId: string,
  acao: "RESOLVIDA" | "DESCARTADA"
) {
  const atividade = await prisma.agenteOperadorAtividade.findFirst({
    where: { id: atividadeId, tenantId: scope.tenantId, empresaId: scope.empresaId, tipo: "PENDENCIA" }
  });
  if (!atividade) throw new AgenteOperadorError("Pendência não encontrada.");
  if (atividade.status !== "ABERTA") throw new AgenteOperadorError("Esta pendência já foi encerrada.");
  await prisma.$transaction(async (tx) => {
    await tx.agenteOperadorAtividade.update({
      where: { id: atividade.id },
      data: { status: acao, resolvidoEm: new Date(), resolvidoPorId: usuarioId }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "AgenteOperadorAtividade",
      entidadeId: atividade.id,
      acao: `AGENTE_PENDENCIA_${acao}`
    });
  });
  publishRealtime(scope, "fiscal");
}

/**
 * Desfaz um lançamento feito pelo agente: estorna a entrada fiscal (devolve o estoque e cancela as
 * contas a pagar em aberto — as regras do estorno valem igual, ex.: conta já baixada impede).
 */
export async function desfazerAtividade(scope: TenantScope, usuarioId: string, atividadeId: string) {
  const atividade = await prisma.agenteOperadorAtividade.findFirst({
    where: { id: atividadeId, tenantId: scope.tenantId, empresaId: scope.empresaId, tipo: "EXECUTADO" }
  });
  if (!atividade) throw new AgenteOperadorError("Lançamento do agente não encontrado.");
  if (atividade.entidade !== "EntradaFiscal" || !atividade.entidadeId) {
    throw new AgenteOperadorError("Esta ação do agente não pode ser desfeita por aqui.");
  }
  await reverseFiscalEntry(scope, atividade.entidadeId, "Desfeito no painel do agente operador.");
  await prisma.$transaction(async (tx) => {
    await tx.agenteOperadorAtividade.update({
      where: { id: atividade.id },
      data: { tipo: "DESFEITO", resolvidoEm: new Date(), resolvidoPorId: usuarioId }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "EntradaFiscal",
      entidadeId: atividade.entidadeId as string,
      acao: "AGENTE_LANCAMENTO_DESFEITO",
      payload: { atividadeId: atividade.id }
    });
  });
  publishRealtime(scope, "fiscal");
}

// ─── Rotina: entrada de notas ───────────────────────────────────────────────────

export type ResultadoCiclo = {
  importadas: number;
  lancadas: number;
  pendencias: number;
  erros: number;
  pendenciasFechadas: number;
  novas: Array<{ tipo: string; titulo: string }>;
};

async function carregarEntradaParaAvaliar(scope: TenantScope, entradaFiscalId: string) {
  return prisma.entradaFiscal.findFirst({
    where: { id: entradaFiscalId, tenantId: scope.tenantId, empresaId: scope.empresaId },
    include: {
      fornecedor: { select: { razaoSocial: true, nomeFantasia: true } },
      parcelas: { select: { valor: true, vencimento: true }, orderBy: { vencimento: "asc" } },
      itens: {
        select: {
          itemNumero: true,
          descricaoFornecedor: true,
          cfop: true,
          ncm: true,
          quantidade: true,
          produtoId: true,
          confiancaVinculo: true,
          revisarVinculo: true,
          finalidade: true,
          finalidadeOrigem: true,
          movimentaEstoque: true
        },
        orderBy: { itemNumero: "asc" }
      }
    }
  });
}

function rotuloNota(e: { numero: string | null; fornecedor: { razaoSocial: string; nomeFantasia: string | null } | null }) {
  const fornecedor = e.fornecedor?.nomeFantasia || e.fornecedor?.razaoSocial || "fornecedor";
  return `NF-e ${e.numero ?? "s/n"} · ${fornecedor}`;
}

/**
 * Pendências de entrada fechadas sozinhas quando a pessoa já resolveu (lançou, estornou ou excluiu
 * a nota pela tela normal) — o painel mostra só o que ainda precisa de alguém.
 */
async function fecharPendenciasResolvidas(scope: TenantScope): Promise<number> {
  const abertas = await prisma.agenteOperadorAtividade.findMany({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, rotina: ROTINA_ENTRADA_NOTAS, tipo: "PENDENCIA", status: "ABERTA", entidade: "EntradaFiscal" },
    select: { id: true, entidadeId: true }
  });
  if (!abertas.length) return 0;
  const ids = abertas.map((a) => a.entidadeId).filter((id): id is string => Boolean(id));
  const aindaPendentes = new Set(
    (await prisma.entradaFiscal.findMany({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: { in: ids }, status: { in: ["AGUARDANDO_CONFERENCIA", "CONFERIDA"] } },
      select: { id: true }
    })).map((e) => e.id)
  );
  const fechar = abertas.filter((a) => !a.entidadeId || !aindaPendentes.has(a.entidadeId)).map((a) => a.id);
  if (!fechar.length) return 0;
  await prisma.agenteOperadorAtividade.updateMany({
    where: { id: { in: fechar }, tenantId: scope.tenantId, empresaId: scope.empresaId },
    data: { status: "RESOLVIDA", resolvidoEm: new Date() }
  });
  return fechar.length;
}

export async function executarRotinaEntradaNotas(
  scope: TenantScope,
  cfg: { valorMaximoAuto: number | null; processarDesde: Date | null }
): Promise<ResultadoCiclo> {
  const resultado: ResultadoCiclo = { importadas: 0, lancadas: 0, pendencias: 0, erros: 0, pendenciasFechadas: 0, novas: [] };
  resultado.pendenciasFechadas = await fecharPendenciasResolvidas(scope);

  // NF-e já baixadas pela distribuição e ainda sem entrada (o XML completo é conferido na
  // importação; resumo sem procNFe é pulado). Só LISTADO:
  // um documento que falhou (ERRO) não é retentado em loop — vira uma atividade de erro e a pessoa
  // reimporta pela tela de distribuição.
  const documentos = await prisma.distribuicaoNfeDocumento.findMany({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      resumo: false,
      tipoEvento: null,
      chaveAcesso: { not: null },
      entradaFiscalId: null,
      status: "LISTADO",
      ...(cfg.processarDesde ? { dataEmissao: { gte: cfg.processarDesde } } : {})
    },
    orderBy: { dataEmissao: "asc" },
    take: LIMITE_NOTAS_POR_CICLO,
    select: { id: true, chaveAcesso: true, emitenteNome: true, valorNfe: true }
  });

  for (const doc of documentos) {
    // Cada documento é importado pelo agente UMA vez. Se alguém excluiu a entrada depois (a
    // exclusão devolve o documento para "Notas recebidas"), a decisão passou a ser da pessoa:
    // o agente não reimporta em loop.
    const jaTratado = await prisma.agenteOperadorAtividade.findFirst({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, rotina: ROTINA_ENTRADA_NOTAS, detalhes: { path: ["documentoId"], equals: doc.id } },
      select: { id: true }
    });
    if (jaTratado) continue;

    let entradaFiscalId: string;
    try {
      const importado = await importDistributedNfeFromStoredXml(scope, doc.id);
      // Ainda só resumo (sem procNFe salvo): o cron de distribuição traz o XML num próximo ciclo.
      if (!importado) continue;
      // Nota que já tinha entrada (lançada à mão) não é responsabilidade do agente.
      if (importado.alreadyImported) continue;
      entradaFiscalId = importado.entradaFiscalId;
      resultado.importadas++;
    } catch (error) {
      resultado.erros++;
      const titulo = `Não consegui importar a NF-e de ${doc.emitenteNome ?? "fornecedor"}`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "ERRO",
        chave: `ERRO:DFE:${doc.id}`,
        titulo,
        mensagem: error instanceof Error ? error.message : String(error),
        entidade: "DistribuicaoNfeDocumento",
        entidadeId: doc.id,
        link: "/erp/entradas-fiscais",
        valor: doc.valorNfe != null ? Number(doc.valorNfe) : undefined,
        detalhes: { documentoId: doc.id }
      });
      if (nova) resultado.novas.push({ tipo: "ERRO", titulo });
      continue;
    }

    const entrada = await carregarEntradaParaAvaliar(scope, entradaFiscalId);
    if (!entrada) continue;
    const rotulo = rotuloNota(entrada);
    const total = Number(entrada.totalNota);
    const link = `/erp/entradas-fiscais/nova?id=${entrada.id}`;

    const avaliacao = avaliarEntradaParaLancamento(
      {
        status: entrada.status,
        totalNota: total,
        itens: entrada.itens.map((i) => ({
          ...i,
          quantidade: Number(i.quantidade),
          confiancaVinculo: i.confiancaVinculo != null ? Number(i.confiancaVinculo) : null
        })),
        parcelas: entrada.parcelas.map((p) => ({ valor: Number(p.valor), vencimento: p.vencimento }))
      },
      { valorMaximo: cfg.valorMaximoAuto }
    );

    if (!avaliacao.pode) {
      resultado.pendencias++;
      const titulo = `${rotulo} precisa de conferência`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "PENDENCIA",
        chave: `PENDENCIA:ENTRADA:${entrada.id}`,
        titulo,
        mensagem: `Importei a nota (${moeda(total)}), mas não lancei: ${avaliacao.motivos[0]}${avaliacao.motivos.length > 1 ? ` (+${avaliacao.motivos.length - 1})` : ""}`,
        entidade: "EntradaFiscal",
        entidadeId: entrada.id,
        link,
        valor: total,
        detalhes: { motivos: avaliacao.motivos, documentoId: doc.id }
      });
      if (nova) resultado.novas.push({ tipo: "PENDENCIA", titulo });
      continue;
    }

    try {
      await processFiscalEntry(scope, entrada.id);
      await prisma.$transaction((tx) =>
        createAuditLog(tx, {
          scope,
          entidade: "EntradaFiscal",
          entidadeId: entrada.id,
          acao: "AGENTE_OPERADOR_LANCOU",
          payload: { rotina: ROTINA_ENTRADA_NOTAS, chaveAcesso: doc.chaveAcesso, total }
        })
      );
      resultado.lancadas++;
      const parcelas = entrada.parcelas.length;
      const titulo = `Lancei a ${rotulo}`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "EXECUTADO",
        chave: `EXECUTADO:ENTRADA:${entrada.id}`,
        titulo,
        mensagem:
          `${entrada.itens.length} ${entrada.itens.length === 1 ? "item" : "itens"}, ${moeda(total)}: ` +
          `estoque atualizado e ${parcelas} ${parcelas === 1 ? "conta a pagar gerada" : "contas a pagar geradas"} conforme as duplicatas do XML.`,
        entidade: "EntradaFiscal",
        entidadeId: entrada.id,
        link,
        valor: total,
        detalhes: { documentoId: doc.id }
      });
      if (nova) resultado.novas.push({ tipo: "EXECUTADO", titulo });
    } catch (error) {
      resultado.erros++;
      const titulo = `${rotulo}: o lançamento falhou`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "PENDENCIA",
        chave: `PENDENCIA:ENTRADA:${entrada.id}`,
        titulo,
        mensagem: error instanceof Error ? error.message : String(error),
        entidade: "EntradaFiscal",
        entidadeId: entrada.id,
        link,
        valor: total,
        detalhes: { motivos: [error instanceof Error ? error.message : String(error)], documentoId: doc.id }
      });
      if (nova) resultado.novas.push({ tipo: "PENDENCIA", titulo });
    }
  }

  return resultado;
}

// ─── Comunicação ────────────────────────────────────────────────────────────────

export function resumoCiclo(r: ResultadoCiclo): string {
  const partes: string[] = [];
  if (r.lancadas) partes.push(`${r.lancadas} ${r.lancadas === 1 ? "nota lançada" : "notas lançadas"}`);
  if (r.pendencias) partes.push(`${r.pendencias} para conferir`);
  if (r.erros) partes.push(`${r.erros} com erro`);
  return partes.length ? partes.join(", ") : "nada novo";
}

async function comunicar(scope: TenantScope, telefone: string | null, r: ResultadoCiclo) {
  if (!r.novas.length) return;
  const resumo = resumoCiclo(r);
  await notificar(scope, {
    setor: "entradas-fiscais",
    tipo: "AGENTE_OPERADOR",
    titulo: `Agente operador: ${resumo}`,
    mensagem: r.novas.slice(0, 5).map((n) => n.titulo).join(" · "),
    link: "/erp/agente-operador"
  }).catch(() => 0);

  if (telefone) {
    const linhas = [
      `🤖 *Agente operador* — ${resumo}`,
      ...r.novas.slice(0, 10).map((n) => `${n.tipo === "EXECUTADO" ? "✅" : n.tipo === "ERRO" ? "⚠️" : "📝"} ${n.titulo}`),
      r.novas.length > 10 ? `… e mais ${r.novas.length - 10}.` : "",
      "Detalhes e desfazer: ERP → Agente operador."
    ].filter(Boolean);
    const config = await getWhatsappRuntime(scope).catch(() => null);
    await sendWhatsappText(config, telefone, linhas.join("\n")).catch(() => undefined);
  }
}

// ─── Ciclo (cron) ───────────────────────────────────────────────────────────────

/** Um ciclo do agente para UMA empresa. Usado pelo cron e pelo botão "Rodar agora". */
export async function executarCicloEmpresa(scope: TenantScope): Promise<ResultadoCiclo | null> {
  const cfg = await prisma.agenteOperadorConfig.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId }
  });
  if (!cfg?.ativo) return null;
  // Módulo retirado do cliente pelo dono do SaaS: a configuração fica guardada, mas nada roda.
  if (!(await agenteOperadorLiberado(scope.tenantId))) return null;
  // Ambiente vem da configuração fiscal (o cron não tem sessão): a entrada nasce no ambiente certo.
  const fiscal = await prisma.configuracaoFiscal.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId },
    select: { ambiente: true }
  });
  const escopo: TenantScope = { tenantId: scope.tenantId, empresaId: scope.empresaId, ambiente: fiscal?.ambiente ?? "HOMOLOGACAO" };

  const vazio: ResultadoCiclo = { importadas: 0, lancadas: 0, pendencias: 0, erros: 0, pendenciasFechadas: 0, novas: [] };
  let resultado = vazio;
  let falha: string | null = null;
  try {
    if (cfg.entradaNotas) {
      resultado = await executarRotinaEntradaNotas(escopo, {
        valorMaximoAuto: cfg.valorMaximoAuto != null ? Number(cfg.valorMaximoAuto) : null,
        processarDesde: cfg.processarDesde
      });
    }
  } catch (error) {
    falha = error instanceof Error ? error.message : String(error);
  }

  await prisma.agenteOperadorConfig.update({
    where: { id: cfg.id },
    data: { ultimaExecucaoEm: new Date(), ultimoResultado: falha ? `Falha: ${falha}`.slice(0, 500) : resumoCiclo(resultado) }
  });
  await comunicar(escopo, cfg.whatsappTelefone, resultado);
  publishRealtime(escopo, "fiscal");
  if (falha) throw new AgenteOperadorError(falha);
  return resultado;
}

export async function runAgenteOperadorCron(): Promise<{
  empresas: number;
  resultados: Array<{ empresaId: string; resumo?: string; erro?: string }>;
}> {
  const ativos = await prisma.agenteOperadorConfig.findMany({
    where: { ativo: true },
    select: { tenantId: true, empresaId: true }
  });
  // Só clientes com o módulo liberado pelo dono do SaaS.
  const liberados = new Set(
    (await prisma.tenant.findMany({
      where: { id: { in: Array.from(new Set(ativos.map((c) => c.tenantId))) }, agenteOperadorHabilitado: true },
      select: { id: true }
    })).map((t) => t.id)
  );
  const configs = ativos.filter((c) => liberados.has(c.tenantId));
  const resultados: Array<{ empresaId: string; resumo?: string; erro?: string }> = [];
  for (const cfg of configs) {
    try {
      const r = await executarCicloEmpresa({ tenantId: cfg.tenantId, empresaId: cfg.empresaId });
      resultados.push({ empresaId: cfg.empresaId, resumo: r ? resumoCiclo(r) : "inativo" });
    } catch (error) {
      resultados.push({ empresaId: cfg.empresaId, erro: error instanceof Error ? error.message : String(error) });
    }
  }
  return { empresas: configs.length, resultados };
}
