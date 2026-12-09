import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { createAuditLog } from "@/lib/audit/audit-service";
import { publishRealtime } from "@/lib/realtime/broker";
import { notificar } from "@/domains/comunicacao/application/comunicacao-use-cases";
import { getWhatsappRuntime, sendWhatsappText } from "@/lib/whatsapp/whatsapp-service";
import { analisarNfeDistribuidaSemGravar, importDistributedNfeFromStoredXml } from "@/lib/services/nfe-distribution";
import { processFiscalEntry, reverseFiscalEntry } from "@/domains/products/application/fiscal-entry-use-cases";
import { ModuloBloqueadoError } from "@/lib/auth/tenant-features";
import { finalidadeEhInsumo, isFinalidadeEntrada } from "@/domains/fiscal/finalidade-entrada";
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

export type DataEntrada = "EMISSAO" | "LANCAMENTO";

export type AgenteOperadorConfigDto = {
  ativo: boolean;
  entradaNotas: boolean;
  somenteObservar: boolean;
  dataEntrada: DataEntrada;
  valorMaximoAuto: number | null;
  processarDesde: string | null;
  whatsappTelefone: string | null;
  ultimaExecucaoEm: string | null;
  ultimoResultado: string | null;
};

function configDto(cfg: {
  ativo: boolean;
  entradaNotas: boolean;
  somenteObservar: boolean;
  dataEntrada: string;
  valorMaximoAuto: Prisma.Decimal | null;
  processarDesde: Date | null;
  whatsappTelefone: string | null;
  ultimaExecucaoEm: Date | null;
  ultimoResultado: string | null;
} | null): AgenteOperadorConfigDto {
  return {
    ativo: cfg?.ativo ?? false,
    entradaNotas: cfg?.entradaNotas ?? true,
    somenteObservar: cfg?.somenteObservar ?? false,
    dataEntrada: cfg?.dataEntrada === "LANCAMENTO" ? "LANCAMENTO" : "EMISSAO",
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
  somenteObservar?: boolean;
  dataEntrada?: DataEntrada;
  valorMaximoAuto?: number | null;
  processarDesde?: string | null;
  whatsappTelefone?: string | null;
};

export async function salvarConfigAgenteOperador(
  scope: TenantScope,
  usuarioId: string,
  input: SalvarConfigInput
): Promise<AgenteOperadorConfigDto> {
  if (input.dataEntrada !== undefined && input.dataEntrada !== "EMISSAO" && input.dataEntrada !== "LANCAMENTO") {
    throw new AgenteOperadorError("Data de entrada inválida (use EMISSAO ou LANCAMENTO).");
  }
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
    somenteObservar: input.somenteObservar,
    dataEntrada: input.dataEntrada,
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
  /** Modo "só observar": o que o agente faria ("LANCARIA" | "PENDENCIA" | "ERRO") e o retrato de cada item. */
  decisao: string | null;
  itens: ItemObservado[];
  criadoEm: string;
  resolvidoEm: string | null;
};

export type ItemObservado = {
  item: number;
  descricao: string;
  quantidade: number;
  produto: string | null;
  confianca: number | null;
  finalidade: string | null;
  finalidadeOrigem: string | null;
  cfopFornecedor: string | null;
  cfopEntrada: string | null;
  movimentaEstoque: boolean;
  /** Item vira produto novo no lançamento e precisa de preço de venda (sugerido pela margem padrão). */
  precisaPreco?: boolean;
  precoSugerido?: number | null;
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
      const detalhes = (a.detalhes ?? {}) as { motivos?: unknown; decisao?: unknown; itens?: unknown };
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
        decisao: typeof detalhes.decisao === "string" ? detalhes.decisao : null,
        itens: Array.isArray(detalhes.itens) ? (detalhes.itens as ItemObservado[]) : [],
        criadoEm: a.criadoEm.toISOString(),
        resolvidoEm: a.resolvidoEm?.toISOString() ?? null
      };
    })
  };
}

type RegistroAtividade = {
  rotina: string;
  tipo: "EXECUTADO" | "PENDENCIA" | "ERRO" | "DESFEITO" | "OBSERVADO";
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
 * "Confirmar e lançar": a pessoa olhou a pendência (o painel mostra, item a item, o produto, a
 * finalidade e o CFOP que serão usados) e autoriza; o agente lança a entrada como está. Item sem
 * produto vira produto novo, finalidade sugerida passa a valer como confirmada (e o produto aprende),
 * teto e demais travas são liberados por essa confirmação. A atividade vira EXECUTADO (pode ser desfeita).
 */
export async function confirmarPendencia(
  scope: TenantScope,
  usuarioId: string,
  atividadeId: string,
  /** Preço de venda (à vista) por número do item, para os itens que viram produto novo. */
  precos: Record<string, number> = {}
) {
  const atividade = await prisma.agenteOperadorAtividade.findFirst({
    where: { id: atividadeId, tenantId: scope.tenantId, empresaId: scope.empresaId, tipo: "PENDENCIA" }
  });
  if (!atividade) throw new AgenteOperadorError("Pendência não encontrada.");
  if (atividade.status !== "ABERTA") throw new AgenteOperadorError("Esta pendência já foi encerrada.");
  if (atividade.entidade !== "EntradaFiscal" || !atividade.entidadeId) {
    throw new AgenteOperadorError("Esta pendência não pode ser confirmada por aqui; abra a nota.");
  }
  const entrada = await carregarEntradaParaAvaliar(scope, atividade.entidadeId);
  if (!entrada) throw new AgenteOperadorError("A nota desta pendência não existe mais.");
  if (entrada.status !== "AGUARDANDO_CONFERENCIA" && entrada.status !== "CONFERIDA") {
    throw new AgenteOperadorError("Esta nota já foi lançada, estornada ou excluída pela tela de entradas.");
  }
  const semQuantidade = entrada.itens.find((i) => !(Number(i.quantidade) > 0));
  if (semQuantidade) {
    throw new AgenteOperadorError(`Item ${semQuantidade.itemNumero} está sem quantidade; abra a nota e corrija antes de lançar.`);
  }

  // Produto novo precisa de preço de venda: o informado pela pessoa ou o da margem padrão da empresa.
  const margens = await margensDaEmpresa(scope);
  const semPreco: string[] = [];
  for (const item of entrada.itens.filter(precisaPrecoNovo)) {
    const informado = Number(precos[String(item.itemNumero)]);
    const vista = informado > 0 ? Math.round(informado * 100) / 100 : precoPorMargem(item, margens.vista);
    if (!vista) {
      semPreco.push(`${item.itemNumero} (${item.descricaoFornecedor})`);
      continue;
    }
    await prisma.entradaFiscalItem.updateMany({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, entradaFiscalId: entrada.id, itemNumero: item.itemNumero },
      data: { precoVendaDefinido: vista, precoVendaPrazoDefinido: precoPorMargem(item, margens.prazo) ?? vista }
    });
  }
  if (semPreco.length) {
    throw new AgenteOperadorError(`Informe o preço de venda do produto novo: item ${semPreco.join(", item ")}.`);
  }

  // A confirmação da pessoa vale como finalidade confirmada (o lançamento também ensina o produto).
  await prisma.entradaFiscalItem.updateMany({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      entradaFiscalId: entrada.id,
      finalidade: { not: null },
      OR: [{ finalidadeOrigem: null }, { finalidadeOrigem: { notIn: ["PRODUTO_FISCAL", "DEPARA", "MANUAL"] } }]
    },
    data: { finalidadeOrigem: "MANUAL" }
  });
  await processFiscalEntry(scope, entrada.id);

  const total = Number(entrada.totalNota);
  const parcelas = entrada.parcelas.length;
  await prisma.$transaction(async (tx) => {
    await tx.agenteOperadorAtividade.update({
      where: { id: atividade.id },
      data: {
        tipo: "EXECUTADO",
        status: "CONCLUIDA",
        titulo: `Lancei a ${rotuloNota(entrada)} (confirmada por você)`,
        mensagem:
          `${entrada.itens.length} ${entrada.itens.length === 1 ? "item" : "itens"}, ${moeda(total)}: ` +
          `estoque atualizado e ${parcelas} ${parcelas === 1 ? "conta a pagar gerada" : "contas a pagar geradas"} conforme as duplicatas do XML.`,
        resolvidoEm: new Date(),
        resolvidoPorId: usuarioId
      }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "AGENTE_PENDENCIA_CONFIRMADA",
      payload: { atividadeId: atividade.id, total }
    });
  });

  // O que a pessoa confirmou virou memória (fornecedor + código → produto, finalidade do produto):
  // as outras pendências do MESMO fornecedor que dependiam disso são lançadas agora, sem novo clique.
  const cfg = await prisma.agenteOperadorConfig.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId },
    select: { valorMaximoAuto: true }
  });
  const aprendidas = entrada.fornecedorId
    ? await lancarPendenciasAprendidas(scope, {
        fornecedorId: entrada.fornecedorId,
        valorMaximo: cfg?.valorMaximoAuto != null ? Number(cfg.valorMaximoAuto) : null
      })
    : { lancadas: 0, titulos: [] };
  publishRealtime(scope, "fiscal");
  return { outrasLancadas: aprendidas.lancadas };
}

/**
 * Pendências que ficaram resolvíveis porque o sistema APRENDEU (uma pessoa confirmou ou lançou
 * outra nota do mesmo fornecedor): itens sem produto ganham o vínculo da memória fornecedor+código,
 * a finalidade igual à do cadastro do produto passa a valer como confirmada, e a nota é reavaliada
 * com as mesmas regras do lançamento automático (inclusive o teto). Se passar, o agente lança.
 */
async function lancarPendenciasAprendidas(
  scope: TenantScope,
  opts: { fornecedorId?: string; valorMaximo: number | null }
): Promise<{ lancadas: number; titulos: string[] }> {
  const resultado = { lancadas: 0, titulos: [] as string[] };
  const abertas = await prisma.agenteOperadorAtividade.findMany({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, rotina: ROTINA_ENTRADA_NOTAS, tipo: "PENDENCIA", status: "ABERTA", entidade: "EntradaFiscal" },
    orderBy: { criadoEm: "asc" },
    take: 50
  });
  for (const atividade of abertas) {
    if (!atividade.entidadeId) continue;
    const entrada = await carregarEntradaParaAvaliar(scope, atividade.entidadeId);
    if (!entrada?.fornecedorId) continue;
    if (opts.fornecedorId && entrada.fornecedorId !== opts.fornecedorId) continue;
    if (entrada.status !== "AGUARDANDO_CONFERENCIA" && entrada.status !== "CONFERIDA") continue;

    let aprendeu = false;
    for (const item of entrada.itens) {
      let produtoId = item.produtoId;
      const dados: Prisma.EntradaFiscalItemUpdateManyMutationInput = {};
      if (!produtoId && item.movimentaEstoque) {
        const memoria = await prisma.produtoFornecedor.findFirst({
          where: { tenantId: scope.tenantId, empresaId: scope.empresaId, fornecedorId: entrada.fornecedorId, codigoFornecedor: item.codigoFornecedor, ativo: true },
          select: { produtoId: true, produto: { select: { ativo: true } } }
        });
        if (memoria?.produto.ativo) {
          produtoId = memoria.produtoId;
          Object.assign(dados, { produtoId, confiancaVinculo: 98, revisarVinculo: false, produtoVinculadoAutomaticamente: true });
        }
      }
      if (produtoId && item.finalidade && !["PRODUTO_FISCAL", "DEPARA", "MANUAL"].includes(item.finalidadeOrigem ?? "")) {
        const fiscal = await prisma.produtoFiscal.findFirst({
          where: { tenantId: scope.tenantId, empresaId: scope.empresaId, produtoId },
          select: { finalidadePadrao: true }
        });
        // Só confirma a finalidade quando é a MESMA do cadastro (o CFOP derivado continua valendo).
        if (fiscal?.finalidadePadrao === item.finalidade) dados.finalidadeOrigem = "PRODUTO_FISCAL";
      }
      if (Object.keys(dados).length) {
        await prisma.entradaFiscalItem.updateMany({
          where: { id: item.id, tenantId: scope.tenantId, empresaId: scope.empresaId, entradaFiscalId: entrada.id },
          data: dados
        });
        aprendeu = true;
      }
    }
    if (!aprendeu) continue;

    const atualizada = await carregarEntradaParaAvaliar(scope, entrada.id);
    if (!atualizada) continue;
    const avaliacao = avaliarEntrada(atualizada, opts.valorMaximo);
    const total = Number(atualizada.totalNota);
    if (!avaliacao.pode) {
      // Continua pendente, mas o painel mostra o que mudou.
      await prisma.agenteOperadorAtividade.update({
        where: { id: atividade.id },
        data: {
          mensagem: `Importei a nota (${moeda(total)}) e preciso da sua confirmação para lançar: ${avaliacao.motivos[0]}${avaliacao.motivos.length > 1 ? ` (+${avaliacao.motivos.length - 1})` : ""}`,
          detalhes: JSON.parse(
            JSON.stringify({ ...((atividade.detalhes ?? {}) as object), motivos: avaliacao.motivos, itens: retratoItens(atualizada, await margensDaEmpresa(scope)) })
          ) as Prisma.InputJsonValue
        }
      });
      continue;
    }
    try {
      await processFiscalEntry(scope, atualizada.id);
    } catch {
      continue; // fica como pendência; a pessoa vê o motivo ao abrir a nota
    }
    const parcelas = atualizada.parcelas.length;
    const titulo = `Lancei a ${rotuloNota(atualizada)} (aprendi com a nota que você confirmou)`;
    await prisma.$transaction(async (tx) => {
      await tx.agenteOperadorAtividade.update({
        where: { id: atividade.id },
        data: {
          tipo: "EXECUTADO",
          status: "CONCLUIDA",
          titulo,
          mensagem:
            `${atualizada.itens.length} ${atualizada.itens.length === 1 ? "item" : "itens"}, ${moeda(total)}: ` +
            `estoque atualizado e ${parcelas} ${parcelas === 1 ? "conta a pagar gerada" : "contas a pagar geradas"} conforme as duplicatas do XML.`,
          resolvidoEm: new Date()
        }
      });
      await createAuditLog(tx, {
        scope,
        entidade: "EntradaFiscal",
        entidadeId: atualizada.id,
        acao: "AGENTE_OPERADOR_LANCOU",
        payload: { rotina: ROTINA_ENTRADA_NOTAS, total, motivo: "pendencia-aprendida" }
      });
    });
    resultado.lancadas++;
    resultado.titulos.push(titulo);
  }
  return resultado;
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
  /** Ciclo em modo "só observar": lancadas/pendencias/erros contam o que o agente FARIA. */
  observacao: boolean;
  importadas: number;
  lancadas: number;
  pendencias: number;
  erros: number;
  pendenciasFechadas: number;
  novas: Array<{ tipo: string; titulo: string }>;
};

async function carregarEntradaParaAvaliar(
  scope: TenantScope,
  entradaFiscalId: string,
  db: Prisma.TransactionClient = prisma
) {
  return db.entradaFiscal.findFirst({
    where: { id: entradaFiscalId, tenantId: scope.tenantId, empresaId: scope.empresaId },
    include: {
      fornecedor: { select: { razaoSocial: true, nomeFantasia: true } },
      parcelas: { select: { valor: true, vencimento: true }, orderBy: { vencimento: "asc" } },
      itens: {
        select: {
          id: true,
          itemNumero: true,
          codigoFornecedor: true,
          descricaoFornecedor: true,
          cfop: true,
          ncm: true,
          quantidade: true,
          produtoId: true,
          confiancaVinculo: true,
          revisarVinculo: true,
          finalidade: true,
          finalidadeOrigem: true,
          cfopEntradaDerivado: true,
          movimentaEstoque: true,
          valorTotal: true,
          fatorConversao: true,
          precoVendaDefinido: true,
          produto: { select: { sku: true, nome: true } }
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

type EntradaParaAvaliar = NonNullable<Awaited<ReturnType<typeof carregarEntradaParaAvaliar>>>;

function avaliarEntrada(entrada: EntradaParaAvaliar, valorMaximo: number | null) {
  return avaliarEntradaParaLancamento(
    {
      status: entrada.status,
      totalNota: Number(entrada.totalNota),
      itens: entrada.itens.map((i) => ({
        ...i,
        quantidade: Number(i.quantidade),
        confiancaVinculo: i.confiancaVinculo != null ? Number(i.confiancaVinculo) : null
      })),
      parcelas: entrada.parcelas.map((p) => ({ valor: Number(p.valor), vencimento: p.vencimento }))
    },
    { valorMaximo }
  );
}

type Margens = { vista: number | null; prazo: number | null };

async function margensDaEmpresa(scope: TenantScope): Promise<Margens> {
  const empresa = await prisma.empresa.findFirst({
    where: { id: scope.empresaId, tenantId: scope.tenantId },
    select: { margemPadraoVistaPct: true, margemPadraoPrazoPct: true }
  });
  return {
    vista: empresa?.margemPadraoVistaPct != null ? Number(empresa.margemPadraoVistaPct) : null,
    prazo: empresa?.margemPadraoPrazoPct != null ? Number(empresa.margemPadraoPrazoPct) : null
  };
}

/** Mesma conta da tela de entrada: custo unitário (na unidade de venda) × (1 + margem/100). */
function precoPorMargem(item: EntradaParaAvaliar["itens"][number], margemPct: number | null): number | null {
  const qtd = Number(item.quantidade);
  const fator = item.fatorConversao != null && Number(item.fatorConversao) > 0 ? Number(item.fatorConversao) : 1;
  if (margemPct == null || margemPct <= 0 || !(qtd > 0)) return null;
  const custo = Number(item.valorTotal) / qtd / fator;
  return custo > 0 ? Math.round((custo * (1 + margemPct / 100) + Number.EPSILON) * 100) / 100 : null;
}

/** Item que o lançamento transformaria em produto novo e que exige preço de venda. */
function precisaPrecoNovo(item: EntradaParaAvaliar["itens"][number]): boolean {
  if (item.produtoId || !item.movimentaEstoque) return false;
  if (item.finalidade && isFinalidadeEntrada(item.finalidade) && finalidadeEhInsumo(item.finalidade)) return false;
  return !(item.precoVendaDefinido != null && Number(item.precoVendaDefinido) > 0);
}

function retratoItens(entrada: EntradaParaAvaliar, margens: Margens = { vista: null, prazo: null }): ItemObservado[] {
  return entrada.itens.map((i) => ({
    precisaPreco: precisaPrecoNovo(i),
    precoSugerido: precisaPrecoNovo(i) ? precoPorMargem(i, margens.vista) : null,
    item: i.itemNumero,
    descricao: i.descricaoFornecedor,
    quantidade: Number(i.quantidade),
    produto: i.produto ? `${i.produto.sku} · ${i.produto.nome}` : null,
    confianca: i.confiancaVinculo != null ? Number(i.confiancaVinculo) : null,
    finalidade: i.finalidade ?? null,
    finalidadeOrigem: i.finalidadeOrigem ?? null,
    cfopFornecedor: i.cfop ?? null,
    cfopEntrada: i.cfopEntradaDerivado ?? null,
    movimentaEstoque: i.movimentaEstoque
  }));
}

type ConfigRotina = { valorMaximoAuto: number | null; processarDesde: Date | null; somenteObservar?: boolean; dataEntrada?: DataEntrada };

/**
 * Documentos da distribuição ainda sem entrada que a rotina deve olhar neste ciclo. Os que já
 * foram tratados (no modo normal) ou já observados (no modo observar) ficam de fora ANTES do
 * limite, para não ocuparem para sempre as vagas do ciclo.
 */
async function documentosParaOCiclo(scope: TenantScope, cfg: ConfigRotina) {
  const tratadas = await prisma.agenteOperadorAtividade.findMany({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      rotina: ROTINA_ENTRADA_NOTAS,
      ...(cfg.somenteObservar ? { tipo: "OBSERVADO" } : { tipo: { not: "OBSERVADO" } })
    },
    select: { detalhes: true }
  });
  const ignorar = new Set(
    tratadas
      .map((a) => (a.detalhes as { documentoId?: unknown } | null)?.documentoId)
      .filter((id): id is string => typeof id === "string")
  );
  const documentos = await prisma.distribuicaoNfeDocumento.findMany({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      resumo: false,
      tipoEvento: null,
      chaveAcesso: { not: null },
      entradaFiscalId: null,
      status: "LISTADO",
      ...(cfg.processarDesde ? { dataEmissao: { gte: cfg.processarDesde } } : {}),
      ...(ignorar.size ? { id: { notIn: Array.from(ignorar) } } : {})
    },
    orderBy: { dataEmissao: "asc" },
    take: LIMITE_NOTAS_POR_CICLO,
    select: { id: true, chaveAcesso: true, emitenteNome: true, valorNfe: true }
  });
  return documentos;
}

/**
 * Modo "só observar": monta cada nota exatamente como o lançamento faria (vínculo, finalidade,
 * CFOP de entrada), decide, e DESFAZ tudo. Fica só a atividade OBSERVADO dizendo o que faria e
 * o retrato de cada item, para o cliente conferir antes de deixar o agente lançar.
 */
async function observarEntradaNotas(scope: TenantScope, cfg: ConfigRotina): Promise<ResultadoCiclo> {
  const resultado: ResultadoCiclo = { observacao: true, importadas: 0, lancadas: 0, pendencias: 0, erros: 0, pendenciasFechadas: 0, novas: [] };
  const documentos = await documentosParaOCiclo(scope, cfg);
  const margens = await margensDaEmpresa(scope);

  for (const doc of documentos) {
    const analise = await analisarNfeDistribuidaSemGravar(scope, doc.id, async (tx, entradaFiscalId) => {
      const entrada = await carregarEntradaParaAvaliar(scope, entradaFiscalId, tx);
      if (!entrada) return null;
      return {
        rotulo: rotuloNota(entrada),
        total: Number(entrada.totalNota),
        parcelas: entrada.parcelas.length,
        avaliacao: avaliarEntrada(entrada, cfg.valorMaximoAuto),
        itens: retratoItens(entrada, margens)
      };
    });
    if (analise.situacao === "SEM_XML" || analise.situacao === "JA_IMPORTADA") continue;

    const valorDoc = doc.valorNfe != null ? Number(doc.valorNfe) : undefined;
    if (analise.situacao === "ERRO" || !analise.resultado) {
      resultado.erros++;
      const titulo = `Não conseguiria importar a NF-e de ${doc.emitenteNome ?? "fornecedor"}`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "OBSERVADO",
        chave: `OBSERVADO:DFE:${doc.id}`,
        titulo,
        mensagem: analise.situacao === "ERRO" ? analise.mensagem : "Entrada não encontrada na análise.",
        entidade: "DistribuicaoNfeDocumento",
        entidadeId: doc.id,
        link: "/erp/entradas-fiscais",
        valor: valorDoc,
        detalhes: { documentoId: doc.id, decisao: "ERRO" }
      });
      if (nova) resultado.novas.push({ tipo: "ERRO", titulo });
      continue;
    }

    const { rotulo, total, parcelas, avaliacao, itens } = analise.resultado;
    resultado.importadas++;
    const lancaria = avaliacao.pode;
    if (lancaria) resultado.lancadas++;
    else resultado.pendencias++;
    const titulo = lancaria ? `Lançaria a ${rotulo}` : `Deixaria a ${rotulo} para conferência`;
    const comEstoque = itens.filter((i) => i.movimentaEstoque).length;
    const mensagem = lancaria
      ? `${itens.length} ${itens.length === 1 ? "item" : "itens"}, ${moeda(total)}: ` +
        `${comEstoque ? `entraria no estoque (${comEstoque} ${comEstoque === 1 ? "item" : "itens"})` : "sem movimento de estoque"} e ` +
        `${parcelas} ${parcelas === 1 ? "conta a pagar" : "contas a pagar"} pelas duplicatas do XML. Nada foi gravado.`
      : `Não lançaria (${moeda(total)}): ${avaliacao.motivos[0]}${avaliacao.motivos.length > 1 ? ` (+${avaliacao.motivos.length - 1})` : ""} Nada foi gravado.`;
    const nova = await registrarAtividade(scope, {
      rotina: ROTINA_ENTRADA_NOTAS,
      tipo: "OBSERVADO",
      chave: `OBSERVADO:DFE:${doc.id}`,
      titulo,
      mensagem,
      entidade: "DistribuicaoNfeDocumento",
      entidadeId: doc.id,
      link: "/erp/entradas-fiscais",
      valor: total,
      detalhes: JSON.parse(
        JSON.stringify({ documentoId: doc.id, decisao: lancaria ? "LANCARIA" : "PENDENCIA", motivos: avaliacao.pode ? [] : avaliacao.motivos, itens })
      ) as Prisma.InputJsonValue
    });
    if (nova) resultado.novas.push({ tipo: lancaria ? "LANCARIA" : "PENDENCIA", titulo });
  }
  return resultado;
}

export async function executarRotinaEntradaNotas(
  scope: TenantScope,
  cfg: ConfigRotina
): Promise<ResultadoCiclo> {
  if (cfg.somenteObservar) return observarEntradaNotas(scope, cfg);
  const resultado: ResultadoCiclo = { observacao: false, importadas: 0, lancadas: 0, pendencias: 0, erros: 0, pendenciasFechadas: 0, novas: [] };
  resultado.pendenciasFechadas = await fecharPendenciasResolvidas(scope);
  // Pendências que alguém destravou lançando outra nota do mesmo fornecedor (pela tela ou pelo painel).
  const aprendidas = await lancarPendenciasAprendidas(scope, { valorMaximo: cfg.valorMaximoAuto });
  resultado.lancadas += aprendidas.lancadas;
  for (const titulo of aprendidas.titulos) resultado.novas.push({ tipo: "EXECUTADO", titulo });

  // NF-e já baixadas pela distribuição e ainda sem entrada (o XML completo é conferido na
  // importação; resumo sem procNFe é pulado). Só LISTADO:
  // um documento que falhou (ERRO) não é retentado em loop — vira uma atividade de erro e a pessoa
  // reimporta pela tela de distribuição.
  const documentos = await documentosParaOCiclo(scope, cfg);

  for (const doc of documentos) {
    // Cada documento é importado pelo agente UMA vez. Se alguém excluiu a entrada depois (a
    // exclusão devolve o documento para "Notas recebidas"), a decisão passou a ser da pessoa:
    // o agente não reimporta em loop.
    const jaTratado = await prisma.agenteOperadorAtividade.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: { not: "OBSERVADO" },
        detalhes: { path: ["documentoId"], equals: doc.id }
      },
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
      // Competência no SPED: a importação grava "recebida hoje"; com EMISSAO a entrada fica no mês
      // em que a nota foi emitida (o atraso em lançar não empurra a nota para o mês seguinte).
      if ((cfg.dataEntrada ?? "EMISSAO") === "EMISSAO") {
        const emitida = await prisma.entradaFiscal.findFirst({
          where: { id: entradaFiscalId, tenantId: scope.tenantId, empresaId: scope.empresaId },
          select: { emitidaEm: true }
        });
        if (emitida?.emitidaEm) {
          await prisma.entradaFiscal.updateMany({
            where: { id: entradaFiscalId, tenantId: scope.tenantId, empresaId: scope.empresaId },
            data: { recebidaEm: emitida.emitidaEm }
          });
        }
      }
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

    const avaliacao = avaliarEntrada(entrada, cfg.valorMaximoAuto);

    if (!avaliacao.pode) {
      resultado.pendencias++;
      const titulo = `${rotulo} precisa de conferência`;
      const nova = await registrarAtividade(scope, {
        rotina: ROTINA_ENTRADA_NOTAS,
        tipo: "PENDENCIA",
        chave: `PENDENCIA:ENTRADA:${entrada.id}`,
        titulo,
        mensagem: `Importei a nota (${moeda(total)}) e preciso da sua confirmação para lançar: ${avaliacao.motivos[0]}${avaliacao.motivos.length > 1 ? ` (+${avaliacao.motivos.length - 1})` : ""}`,
        entidade: "EntradaFiscal",
        entidadeId: entrada.id,
        link,
        valor: total,
        detalhes: JSON.parse(
          JSON.stringify({ motivos: avaliacao.motivos, documentoId: doc.id, itens: retratoItens(entrada, await margensDaEmpresa(scope)) })
        ) as Prisma.InputJsonValue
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
  if (r.observacao) {
    if (r.lancadas) partes.push(`lançaria ${r.lancadas} ${r.lancadas === 1 ? "nota" : "notas"}`);
    if (r.pendencias) partes.push(`deixaria ${r.pendencias} para conferir`);
    if (r.erros) partes.push(`${r.erros} com erro`);
    return `só observando: ${partes.length ? partes.join(", ") : "nada novo"}`;
  }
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
      ...r.novas.slice(0, 10).map((n) => `${n.tipo === "EXECUTADO" ? "✅" : n.tipo === "LANCARIA" ? "👀" : n.tipo === "ERRO" ? "⚠️" : "📝"} ${n.titulo}`),
      r.novas.length > 10 ? `… e mais ${r.novas.length - 10}.` : "",
      r.novas.some((n) => n.tipo === "PENDENCIA") && !r.observacao
        ? "As pendências esperam sua confirmação: ERP → Agente operador → Confirmar e lançar."
        : "Detalhes e desfazer: ERP → Agente operador."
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

  const vazio: ResultadoCiclo = { observacao: cfg.somenteObservar, importadas: 0, lancadas: 0, pendencias: 0, erros: 0, pendenciasFechadas: 0, novas: [] };
  let resultado = vazio;
  let falha: string | null = null;
  try {
    if (cfg.entradaNotas) {
      resultado = await executarRotinaEntradaNotas(escopo, {
        valorMaximoAuto: cfg.valorMaximoAuto != null ? Number(cfg.valorMaximoAuto) : null,
        processarDesde: cfg.processarDesde,
        somenteObservar: cfg.somenteObservar,
        dataEntrada: cfg.dataEntrada === "LANCAMENTO" ? "LANCAMENTO" : "EMISSAO"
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
