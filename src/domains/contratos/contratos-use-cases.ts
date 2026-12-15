import { createHash } from "node:crypto";
import type { ModalidadeEmpreitada, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { scopedByTenantCompany, scopedByTenantCompanyAmbiente } from "@/lib/auth/dev-session";
import { createAuditLog } from "@/lib/audit/audit-service";

/**
 * CONTRATOS (licitações e contratos com órgãos/clientes).
 *
 * O cadastro é o mesmo `ObraContrato` do Lucro Presumido (as medições já vinculadas a ele contam
 * aqui sem retrabalho), estendido com o que o controle de um contrato público pede: licitação e
 * processo, valor global, vigência, gestor, termos aditivos (prazo/valor), notas de empenho e as
 * notas fiscais emitidas contra o contrato. Daí saem saldo a faturar, saldo de empenho, recebido
 * e o alerta de vencimento.
 */

export class ContratoError extends Error {}

export const TIPOS_OBJETO = ["OBRA", "SERVICO", "FORNECIMENTO"] as const;
export type TipoObjeto = (typeof TIPOS_OBJETO)[number];

export const MODALIDADES_LICITACAO = [
  "PREGAO_ELETRONICO",
  "PREGAO_PRESENCIAL",
  "CONCORRENCIA",
  "TOMADA_PRECOS",
  "CONVITE",
  "DISPENSA",
  "INEXIGIBILIDADE",
  "ADESAO_ATA",
  "CHAMAMENTO",
  "OUTRA"
] as const;

export const TIPOS_ADITIVO = ["PRAZO", "VALOR", "PRAZO_VALOR", "SUPRESSAO", "REAJUSTE", "APOSTILAMENTO", "OUTRO"] as const;
export type TipoAditivo = (typeof TIPOS_ADITIVO)[number];

const MODALIDADES_EMPREITADA: ModalidadeEmpreitada[] = ["TOTAL", "PARCIAL", "ADMINISTRACAO"];

export type StatusContrato = "VIGENTE" | "VENCENDO" | "VENCIDO" | "ENCERRADO" | "SEM_VIGENCIA";

/** Números do contrato calculados a partir do cadastro, aditivos, empenhos e notas. */
export type IndicadoresContrato = {
  valorGlobal: number;
  valorAditivos: number;
  valorAtualizado: number;
  vigenciaFimAtual: string | null;
  diasParaVencer: number | null;
  empenhado: number;
  faturado: number;
  recebido: number;
  aReceber: number;
  saldoContrato: number;
  saldoEmpenho: number;
  percentualExecutado: number;
  notasEmitidas: number;
  status: StatusContrato;
  alertas: string[];
};

export type ContratoResumo = IndicadoresContrato & {
  id: string;
  numero: string;
  descricao: string | null;
  tipoObjeto: TipoObjeto;
  contratante: string | null;
  documento: string | null;
  clienteId: string | null;
  clienteNome: string | null;
  modalidade: ModalidadeEmpreitada;
  modalidadeLicitacao: string | null;
  numeroLicitacao: string | null;
  numeroProcesso: string | null;
  dataAssinatura: string | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  gestorContrato: string | null;
  avisoDiasAntes: number;
  observacoes: string | null;
  ativo: boolean;
};

export type AditivoDto = {
  id: string;
  numero: string;
  tipo: string;
  dataAssinatura: string;
  valor: number;
  novaVigenciaFim: string | null;
  descricao: string | null;
};

export type EmpenhoDto = { id: string; numero: string; data: string; valor: number; descricao: string | null };

export type NotaContratoDto = {
  id: string;
  modelo: string;
  numero: string | null;
  status: string;
  emitidaEm: string | null;
  destinatario: string | null;
  total: number;
  valorLiquido: number;
  recebido: number;
};

export const TIPOS_ANEXO = ["CONTRATO", "ADITIVO", "EMPENHO", "EDITAL", "ATA", "OUTRO"] as const;
export type AnexoDto = { id: string; nome: string; tipoDocumento: string; mimeType: string; tamanho: number; criadoEm: string };

export type ContratoDetalhe = ContratoResumo & {
  anexos: AnexoDto[];
  aditivos: AditivoDto[];
  empenhos: EmpenhoDto[];
  notas: NotaContratoDto[];
  /** Notas autorizadas do mesmo cliente/CNPJ ainda sem contrato: candidatas a vincular. */
  sugestoes: NotaContratoDto[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (v == null ? 0 : Number(v));
const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const DIA_MS = 86_400_000;

const texto = (v: unknown, max = 200): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

/** "AAAA-MM-DD" (ou ISO) → meio-dia UTC, para a data não "voltar um dia" no fuso do Brasil. */
function data(v: unknown, campo: string, obrigatoria = false): Date | null {
  const s = typeof v === "string" ? v.trim().slice(0, 10) : "";
  if (!s) {
    if (obrigatoria) throw new ContratoError(`Informe ${campo}.`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ContratoError(`Data inválida em ${campo}.`);
  const d = new Date(`${s}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new ContratoError(`Data inválida em ${campo}.`);
  return d;
}

function valor(v: unknown, campo: string, { permiteNegativo = false } = {}): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) throw new ContratoError(`Valor inválido em ${campo}.`);
  if (!permiteNegativo && n < 0) throw new ContratoError(`${campo} não pode ser negativo.`);
  return round2(n);
}

const inicioDoDia = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/**
 * Cálculo puro (sem banco) dos indicadores do contrato. Testado em scripts/test-contratos.ts.
 * - vigência atual = a maior entre a original e as prorrogações dos aditivos;
 * - valor atualizado = global + soma dos aditivos (supressão é negativa);
 * - faturado = notas AUTORIZADAS vinculadas; recebido = baixas das contas a receber dessas notas.
 */
export function calcularIndicadores(
  c: {
    ativo: boolean;
    valorGlobal: number | null;
    vigenciaFim: Date | null;
    avisoDiasAntes: number;
    aditivos: Array<{ valor: number; novaVigenciaFim: Date | null }>;
    empenhos: Array<{ valor: number }>;
    notas: Array<{ total: number; recebido: number }>;
  },
  hoje: Date = new Date()
): IndicadoresContrato {
  const valorGlobal = round2(c.valorGlobal ?? 0);
  const valorAditivos = round2(c.aditivos.reduce((s, a) => s + a.valor, 0));
  const valorAtualizado = round2(valorGlobal + valorAditivos);
  const prorrogacoes = c.aditivos.map((a) => a.novaVigenciaFim).filter((d): d is Date => Boolean(d));
  const fim = [c.vigenciaFim, ...prorrogacoes]
    .filter((d): d is Date => Boolean(d))
    .reduce<Date | null>((max, d) => (!max || d > max ? d : max), null);
  const diasParaVencer = fim ? Math.round((inicioDoDia(fim) - inicioDoDia(hoje)) / DIA_MS) : null;

  const empenhado = round2(c.empenhos.reduce((s, e) => s + e.valor, 0));
  const faturado = round2(c.notas.reduce((s, n) => s + n.total, 0));
  const recebido = round2(c.notas.reduce((s, n) => s + n.recebido, 0));
  const saldoContrato = round2(valorAtualizado - faturado);
  const saldoEmpenho = round2(empenhado - faturado);
  const percentualExecutado = valorAtualizado > 0 ? round2((faturado / valorAtualizado) * 100) : 0;

  let status: StatusContrato;
  if (!c.ativo) status = "ENCERRADO";
  else if (diasParaVencer === null) status = "SEM_VIGENCIA";
  else if (diasParaVencer < 0) status = "VENCIDO";
  else if (diasParaVencer <= c.avisoDiasAntes) status = "VENCENDO";
  else status = "VIGENTE";

  const alertas: string[] = [];
  if (c.ativo && diasParaVencer !== null) {
    if (diasParaVencer < 0) alertas.push(`Vigência encerrada há ${-diasParaVencer} dia(s): providencie aditivo de prazo ou encerre o contrato.`);
    else if (diasParaVencer <= c.avisoDiasAntes) alertas.push(`Vence em ${diasParaVencer} dia(s).`);
  }
  if (valorAtualizado > 0 && faturado > valorAtualizado) {
    alertas.push("Faturado acima do valor do contrato: falta aditivo de valor.");
  } else if (c.ativo && valorAtualizado > 0 && percentualExecutado >= 90) {
    alertas.push(`${percentualExecutado.toLocaleString("pt-BR")}% executado: saldo do contrato acabando.`);
  }
  if (empenhado > 0 && faturado > empenhado) {
    alertas.push("Faturado acima do empenhado: peça novo empenho antes de emitir mais notas.");
  }
  if (valorGlobal > 0 && valorAditivos > 0 && valorAditivos > valorGlobal * 0.25) {
    alertas.push("Acréscimos passam de 25% do valor original (limite legal usual para compras/serviços; reformas: 50%).");
  }

  return {
    valorGlobal,
    valorAditivos,
    valorAtualizado,
    vigenciaFimAtual: iso(fim),
    diasParaVencer,
    empenhado,
    faturado,
    recebido,
    aReceber: round2(faturado - recebido),
    saldoContrato,
    saldoEmpenho,
    percentualExecutado,
    notasEmitidas: c.notas.length,
    status,
    alertas
  };
}

const NOTA_SELECT = {
  id: true,
  modelo: true,
  numero: true,
  numeroNfse: true,
  status: true,
  emitidaEm: true,
  autorizadaEm: true,
  destinatarioNome: true,
  total: true,
  valorLiquido: true,
  contasReceber: { select: { valorPago: true } }
} satisfies Prisma.NotaFiscalSelect;

type NotaSelecionada = Prisma.NotaFiscalGetPayload<{ select: typeof NOTA_SELECT }>;

function notaDto(n: NotaSelecionada): NotaContratoDto {
  return {
    id: n.id,
    modelo: n.modelo,
    numero: n.numeroNfse ?? n.numero,
    status: n.status,
    emitidaEm: iso(n.emitidaEm ?? n.autorizadaEm),
    destinatario: n.destinatarioNome,
    total: round2(num(n.total)),
    valorLiquido: round2(num(n.valorLiquido)),
    recebido: round2(n.contasReceber.reduce((s, c) => s + num(c.valorPago), 0))
  };
}

const CONTRATO_INCLUDE = (scope: TenantScope) =>
  ({
    cliente: { select: { razaoSocial: true } },
    aditivos: { orderBy: { dataAssinatura: "asc" } },
    empenhos: { orderBy: { data: "asc" } },
    notas: {
      where: { ...scopedByTenantCompanyAmbiente(scope), status: "AUTORIZADA" },
      select: NOTA_SELECT,
      orderBy: { emitidaEm: "asc" }
    }
  }) satisfies Prisma.ObraContratoInclude;

type ContratoCarregado = Prisma.ObraContratoGetPayload<{ include: ReturnType<typeof CONTRATO_INCLUDE> }>;

function montarResumo(c: ContratoCarregado, hoje: Date): ContratoResumo {
  const indicadores = calcularIndicadores(
    {
      ativo: c.ativo,
      valorGlobal: c.valorGlobal == null ? null : num(c.valorGlobal),
      vigenciaFim: c.vigenciaFim,
      avisoDiasAntes: c.avisoDiasAntes,
      aditivos: c.aditivos.map((a) => ({ valor: num(a.valor), novaVigenciaFim: a.novaVigenciaFim })),
      empenhos: c.empenhos.map((e) => ({ valor: num(e.valor) })),
      notas: c.notas.map((n) => {
        const dto = notaDto(n);
        return { total: dto.total, recebido: dto.recebido };
      })
    },
    hoje
  );
  return {
    id: c.id,
    numero: c.numero,
    descricao: c.descricao,
    tipoObjeto: (TIPOS_OBJETO as readonly string[]).includes(c.tipoObjeto) ? (c.tipoObjeto as TipoObjeto) : "OBRA",
    contratante: c.contratante ?? c.cliente?.razaoSocial ?? null,
    documento: c.documento,
    clienteId: c.clienteId,
    clienteNome: c.cliente?.razaoSocial ?? null,
    modalidade: c.modalidade,
    modalidadeLicitacao: c.modalidadeLicitacao,
    numeroLicitacao: c.numeroLicitacao,
    numeroProcesso: c.numeroProcesso,
    dataAssinatura: iso(c.dataAssinatura),
    vigenciaInicio: iso(c.vigenciaInicio),
    vigenciaFim: iso(c.vigenciaFim),
    gestorContrato: c.gestorContrato,
    avisoDiasAntes: c.avisoDiasAntes,
    observacoes: c.observacoes,
    ativo: c.ativo,
    ...indicadores
  };
}

const ORDEM_STATUS: Record<StatusContrato, number> = { VENCIDO: 0, VENCENDO: 1, VIGENTE: 2, SEM_VIGENCIA: 3, ENCERRADO: 4 };

/** Todos os contratos da empresa com saldo, faturado, empenho e situação da vigência. */
export async function listarContratos(scope: TenantScope, hoje: Date = new Date()): Promise<ContratoResumo[]> {
  const contratos = await prisma.obraContrato.findMany({
    where: scopedByTenantCompany(scope),
    include: CONTRATO_INCLUDE(scope),
    orderBy: { numero: "asc" }
  });
  return contratos
    .map((c) => montarResumo(c, hoje))
    .sort(
      (a, b) =>
        ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status] ||
        (a.diasParaVencer ?? Number.MAX_SAFE_INTEGER) - (b.diasParaVencer ?? Number.MAX_SAFE_INTEGER) ||
        a.numero.localeCompare(b.numero)
    );
}

async function carregarContrato(scope: TenantScope, id: string) {
  const contrato = await prisma.obraContrato.findFirst({
    where: { id, ...scopedByTenantCompany(scope) },
    include: CONTRATO_INCLUDE(scope)
  });
  if (!contrato) throw new ContratoError("Contrato não encontrado nesta empresa.");
  return contrato;
}

/** Contrato com aditivos, empenhos, todas as notas vinculadas e as notas sugeridas para vincular. */
export async function detalheContrato(scope: TenantScope, id: string, hoje: Date = new Date()): Promise<ContratoDetalhe> {
  const contrato = await carregarContrato(scope, id);
  const notasTodas = await prisma.notaFiscal.findMany({
    where: { ...scopedByTenantCompanyAmbiente(scope), obraContratoId: contrato.id, status: { not: "RASCUNHO" } },
    select: NOTA_SELECT,
    orderBy: [{ emitidaEm: "desc" }, { criadoEm: "desc" }]
  });

  const filtrosCliente: Prisma.NotaFiscalWhereInput[] = [];
  if (contrato.clienteId) filtrosCliente.push({ clienteId: contrato.clienteId });
  if (contrato.documento) filtrosCliente.push({ destinatarioDocumento: contrato.documento });
  const sugestoes = filtrosCliente.length
    ? await prisma.notaFiscal.findMany({
        where: { ...scopedByTenantCompanyAmbiente(scope), obraContratoId: null, status: "AUTORIZADA", OR: filtrosCliente },
        select: NOTA_SELECT,
        orderBy: { emitidaEm: "desc" },
        take: 200
      })
    : [];

  const anexos = await prisma.contratoAnexo.findMany({
    where: { ...scopedByTenantCompany(scope), contratoId: contrato.id },
    select: { id: true, nome: true, tipoDocumento: true, mimeType: true, tamanho: true, criadoEm: true },
    orderBy: { criadoEm: "desc" }
  });

  return {
    ...montarResumo(contrato, hoje),
    anexos: anexos.map((a) => ({ ...a, criadoEm: a.criadoEm.toISOString() })),
    aditivos: contrato.aditivos.map((a) => ({
      id: a.id,
      numero: a.numero,
      tipo: a.tipo,
      dataAssinatura: iso(a.dataAssinatura) ?? "",
      valor: round2(num(a.valor)),
      novaVigenciaFim: iso(a.novaVigenciaFim),
      descricao: a.descricao
    })),
    empenhos: contrato.empenhos.map((e) => ({
      id: e.id,
      numero: e.numero,
      data: iso(e.data) ?? "",
      valor: round2(num(e.valor)),
      descricao: e.descricao
    })),
    notas: notasTodas.map(notaDto),
    sugestoes: sugestoes.map(notaDto)
  };
}

export type SalvarContratoInput = {
  id?: unknown;
  numero?: unknown;
  descricao?: unknown;
  tipoObjeto?: unknown;
  clienteId?: unknown;
  contratante?: unknown;
  documento?: unknown;
  modalidade?: unknown;
  modalidadeLicitacao?: unknown;
  numeroLicitacao?: unknown;
  numeroProcesso?: unknown;
  valorGlobal?: unknown;
  dataAssinatura?: unknown;
  vigenciaInicio?: unknown;
  vigenciaFim?: unknown;
  gestorContrato?: unknown;
  avisoDiasAntes?: unknown;
  observacoes?: unknown;
  ativo?: unknown;
};

/** Cria (sem id) ou atualiza (com id) um contrato. Número é único por empresa. */
export async function salvarContrato(scope: TenantScope, input: SalvarContratoInput, usuarioId?: string): Promise<ContratoResumo> {
  const numero = texto(input.numero, 60);
  if (!numero) throw new ContratoError("Informe o número do contrato (ex.: 006/2026).");
  const tipoObjeto = (TIPOS_OBJETO as readonly string[]).includes(String(input.tipoObjeto)) ? (input.tipoObjeto as TipoObjeto) : "OBRA";
  const modalidade = MODALIDADES_EMPREITADA.includes(input.modalidade as ModalidadeEmpreitada)
    ? (input.modalidade as ModalidadeEmpreitada)
    : "TOTAL";
  const modalidadeLicitacao = texto(input.modalidadeLicitacao, 40);
  if (modalidadeLicitacao && !(MODALIDADES_LICITACAO as readonly string[]).includes(modalidadeLicitacao)) {
    throw new ContratoError("Modalidade de licitação inválida.");
  }
  const vigenciaInicio = data(input.vigenciaInicio, "o início da vigência");
  const vigenciaFim = data(input.vigenciaFim, "o fim da vigência");
  if (vigenciaInicio && vigenciaFim && vigenciaFim < vigenciaInicio) {
    throw new ContratoError("O fim da vigência é anterior ao início.");
  }
  const aviso = input.avisoDiasAntes === undefined || input.avisoDiasAntes === "" ? 60 : Number(input.avisoDiasAntes);
  if (!Number.isInteger(aviso) || aviso < 0 || aviso > 365) throw new ContratoError("Aviso de vencimento deve ser de 0 a 365 dias.");

  let clienteId = texto(input.clienteId, 40);
  let contratante = texto(input.contratante, 200);
  let documento = texto(input.documento, 20)?.replace(/\D/g, "") || null;
  if (clienteId) {
    const cliente = await prisma.cliente.findFirst({
      where: { id: clienteId, ...scopedByTenantCompany(scope) },
      select: { id: true, razaoSocial: true, documento: true }
    });
    if (!cliente) throw new ContratoError("Cliente (órgão contratante) não encontrado nesta empresa.");
    clienteId = cliente.id;
    contratante = contratante ?? cliente.razaoSocial;
    documento = documento ?? (cliente.documento.replace(/\D/g, "") || null);
  }

  const dados = {
    numero,
    descricao: texto(input.descricao, 500),
    tipoObjeto,
    clienteId,
    contratante,
    documento,
    modalidade,
    modalidadeLicitacao,
    numeroLicitacao: texto(input.numeroLicitacao, 60),
    numeroProcesso: texto(input.numeroProcesso, 60),
    valorGlobal: valor(input.valorGlobal, "Valor global"),
    dataAssinatura: data(input.dataAssinatura, "a data de assinatura"),
    vigenciaInicio,
    vigenciaFim,
    gestorContrato: texto(input.gestorContrato, 200),
    avisoDiasAntes: aviso,
    observacoes: texto(input.observacoes, 2000),
    ativo: input.ativo === undefined ? true : Boolean(input.ativo)
  };

  const id = texto(input.id, 40);
  const existente = id ? await prisma.obraContrato.findFirst({ where: { id, ...scopedByTenantCompany(scope) }, select: { id: true } }) : null;
  if (id && !existente) throw new ContratoError("Contrato não encontrado nesta empresa.");
  const mesmoNumero = await prisma.obraContrato.findFirst({
    where: { ...scopedByTenantCompany(scope), numero, ...(existente ? { NOT: { id: existente.id } } : {}) },
    select: { id: true }
  });
  if (mesmoNumero) throw new ContratoError(`Já existe um contrato com o número ${numero}.`);

  const salvo = await prisma.$transaction(async (tx) => {
    const c = existente
      ? await tx.obraContrato.update({ where: { id: existente.id }, data: dados })
      : await tx.obraContrato.create({ data: { ...scopedByTenantCompany(scope), ...dados } });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: c.id,
      acao: existente ? "CONTRATO_ATUALIZADO" : "CONTRATO_CRIADO",
      payload: { numero: c.numero, valorGlobal: dados.valorGlobal, vigenciaFim: iso(dados.vigenciaFim), ativo: dados.ativo }
    });
    return c;
  });
  return montarResumo(await carregarContrato(scope, salvo.id), new Date());
}

/** Registra termo aditivo/apostilamento (prazo e/ou valor). */
export async function adicionarAditivo(
  scope: TenantScope,
  contratoId: string,
  input: { numero?: unknown; tipo?: unknown; dataAssinatura?: unknown; valor?: unknown; novaVigenciaFim?: unknown; descricao?: unknown },
  usuarioId?: string
): Promise<AditivoDto> {
  const contrato = await carregarContrato(scope, contratoId);
  const numero = texto(input.numero, 60);
  if (!numero) throw new ContratoError("Informe o número do aditivo (ex.: 1º TA).");
  const tipo = (TIPOS_ADITIVO as readonly string[]).includes(String(input.tipo)) ? (input.tipo as TipoAditivo) : null;
  if (!tipo) throw new ContratoError("Tipo de aditivo inválido.");
  const dataAssinatura = data(input.dataAssinatura, "a data de assinatura do aditivo", true)!;
  let v = valor(input.valor, "Valor do aditivo", { permiteNegativo: true }) ?? 0;
  if (tipo === "SUPRESSAO" && v > 0) v = -v;
  const novaVigenciaFim = data(input.novaVigenciaFim, "a nova data de fim da vigência");
  if ((tipo === "PRAZO" || tipo === "PRAZO_VALOR") && !novaVigenciaFim) {
    throw new ContratoError("Aditivo de prazo precisa da nova data de fim da vigência.");
  }
  if ((tipo === "VALOR" || tipo === "PRAZO_VALOR" || tipo === "SUPRESSAO" || tipo === "REAJUSTE") && v === 0) {
    throw new ContratoError("Informe o valor do aditivo.");
  }

  const a = await prisma.$transaction(async (tx) => {
    const criado = await tx.contratoAditivo.create({
      data: { ...scopedByTenantCompany(scope), contratoId: contrato.id, numero, tipo, dataAssinatura, valor: v, novaVigenciaFim, descricao: texto(input.descricao, 500) }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: contrato.id,
      acao: "CONTRATO_ADITIVO_CRIADO",
      payload: { aditivoId: criado.id, numero, tipo, valor: v, novaVigenciaFim: iso(novaVigenciaFim) }
    });
    return criado;
  });
  return { id: a.id, numero: a.numero, tipo: a.tipo, dataAssinatura: iso(a.dataAssinatura) ?? "", valor: v, novaVigenciaFim: iso(a.novaVigenciaFim), descricao: a.descricao };
}

/** Registra nota de empenho do órgão. Anulação de empenho = valor negativo. */
export async function adicionarEmpenho(
  scope: TenantScope,
  contratoId: string,
  input: { numero?: unknown; data?: unknown; valor?: unknown; descricao?: unknown },
  usuarioId?: string
): Promise<EmpenhoDto> {
  const contrato = await carregarContrato(scope, contratoId);
  const numero = texto(input.numero, 60);
  if (!numero) throw new ContratoError("Informe o número do empenho (ex.: 2026NE000123).");
  const dataEmpenho = data(input.data, "a data do empenho", true)!;
  const v = valor(input.valor, "Valor do empenho", { permiteNegativo: true });
  if (!v) throw new ContratoError("Informe o valor do empenho (anulação: valor negativo).");

  const e = await prisma.$transaction(async (tx) => {
    const criado = await tx.contratoEmpenho.create({
      data: { ...scopedByTenantCompany(scope), contratoId: contrato.id, numero, data: dataEmpenho, valor: v, descricao: texto(input.descricao, 500) }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: contrato.id,
      acao: "CONTRATO_EMPENHO_CRIADO",
      payload: { empenhoId: criado.id, numero, valor: v }
    });
    return criado;
  });
  return { id: e.id, numero: e.numero, data: iso(e.data) ?? "", valor: v, descricao: e.descricao };
}

/** Exclui um aditivo, empenho ou anexo lançado por engano (sempre dentro do contrato e da empresa). */
export async function excluirItemContrato(
  scope: TenantScope,
  contratoId: string,
  tipo: "aditivo" | "empenho" | "anexo",
  itemId: string,
  usuarioId?: string
): Promise<void> {
  const contrato = await carregarContrato(scope, contratoId);
  const where = { id: itemId, contratoId: contrato.id, ...scopedByTenantCompany(scope) };
  await prisma.$transaction(async (tx) => {
    const r =
      tipo === "aditivo"
        ? await tx.contratoAditivo.deleteMany({ where })
        : tipo === "empenho"
          ? await tx.contratoEmpenho.deleteMany({ where })
          : await tx.contratoAnexo.deleteMany({ where });
    if (r.count === 0) throw new ContratoError(tipo === "aditivo" ? "Aditivo não encontrado." : tipo === "empenho" ? "Empenho não encontrado." : "Anexo não encontrado.");
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: contrato.id,
      acao: tipo === "aditivo" ? "CONTRATO_ADITIVO_EXCLUIDO" : tipo === "empenho" ? "CONTRATO_EMPENHO_EXCLUIDO" : "CONTRATO_ANEXO_EXCLUIDO",
      payload: { itemId }
    });
  });
}

/**
 * Vincula (ou desvincula) notas fiscais ao contrato. Só mexe em notas desta empresa; ao vincular,
 * aceita notas sem contrato ou de outro contrato (troca); ao desvincular, só as deste contrato.
 */
export async function vincularNotasContrato(
  scope: TenantScope,
  contratoId: string,
  notaIds: string[],
  vincular: boolean,
  usuarioId?: string
): Promise<{ alteradas: number }> {
  const contrato = await carregarContrato(scope, contratoId);
  const ids = [...new Set(notaIds.filter((id) => typeof id === "string" && id))].slice(0, 500);
  if (!ids.length) throw new ContratoError("Selecione ao menos uma nota.");
  return prisma.$transaction(async (tx) => {
    const r = await tx.notaFiscal.updateMany({
      where: { id: { in: ids }, ...scopedByTenantCompany(scope), ...(vincular ? {} : { obraContratoId: contrato.id }) },
      data: { obraContratoId: vincular ? contrato.id : null }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: contrato.id,
      acao: vincular ? "CONTRATO_NOTAS_VINCULADAS" : "CONTRATO_NOTAS_DESVINCULADAS",
      payload: { notaIds: ids, alteradas: r.count }
    });
    return { alteradas: r.count };
  });
}

// ─── Anexos (PDF do contrato, aditivos, empenhos, edital, ata) ────────────────────────────────

export const ANEXO_MAX_BYTES = 10 * 1024 * 1024;
const ANEXOS_POR_CONTRATO = 50;

/** Tipo real do arquivo pela assinatura (não confia na extensão nem no mimeType do navegador). */
export function tipoDoArquivo(buffer: Buffer): "application/pdf" | "image/png" | "image/jpeg" | null {
  if (buffer.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  return null;
}

/** Anexa um arquivo (PDF, ou foto/scan PNG/JPEG) ao contrato. Mesmo arquivo duas vezes é recusado. */
export async function anexarArquivo(
  scope: TenantScope,
  contratoId: string,
  input: { nome: string; buffer: Buffer; tipoDocumento?: unknown },
  usuarioId?: string
): Promise<AnexoDto> {
  const contrato = await carregarContrato(scope, contratoId);
  if (!input.buffer.length) throw new ContratoError("O arquivo está vazio.");
  if (input.buffer.length > ANEXO_MAX_BYTES) throw new ContratoError("Arquivo acima de 10 MB. Comprima o PDF e tente de novo.");
  const mimeType = tipoDoArquivo(input.buffer);
  if (!mimeType) throw new ContratoError("Envie um PDF (ou foto PNG/JPEG do documento).");
  const tipoDocumento = (TIPOS_ANEXO as readonly string[]).includes(String(input.tipoDocumento)) ? String(input.tipoDocumento) : "CONTRATO";
  const nome = (input.nome || "documento").replace(/[\\/\r\n"]/g, "_").trim().slice(0, 150) || "documento";
  const sha256 = createHash("sha256").update(input.buffer).digest("hex");

  const where = { ...scopedByTenantCompany(scope), contratoId: contrato.id };
  if ((await prisma.contratoAnexo.count({ where })) >= ANEXOS_POR_CONTRATO) {
    throw new ContratoError(`Limite de ${ANEXOS_POR_CONTRATO} anexos por contrato.`);
  }
  if (await prisma.contratoAnexo.findFirst({ where: { ...where, sha256 }, select: { id: true } })) {
    throw new ContratoError("Este arquivo já está anexado ao contrato.");
  }

  const a = await prisma.$transaction(async (tx) => {
    const criado = await tx.contratoAnexo.create({
      data: { ...where, tipoDocumento, nome, mimeType, tamanho: input.buffer.length, sha256, conteudo: input.buffer, enviadoPorId: usuarioId ?? null },
      select: { id: true, nome: true, tipoDocumento: true, mimeType: true, tamanho: true, criadoEm: true }
    });
    await createAuditLog(tx, {
      scope,
      usuarioId,
      entidade: "ObraContrato",
      entidadeId: contrato.id,
      acao: "CONTRATO_ANEXO_CRIADO",
      payload: { anexoId: criado.id, nome, tipoDocumento, tamanho: input.buffer.length, sha256 }
    });
    return criado;
  });
  return { ...a, criadoEm: a.criadoEm.toISOString() };
}

/** Conteúdo de um anexo, sempre dentro do contrato e da empresa do usuário. */
export async function baixarAnexo(scope: TenantScope, contratoId: string, anexoId: string) {
  const anexo = await prisma.contratoAnexo.findFirst({
    where: { id: anexoId, contratoId, ...scopedByTenantCompany(scope) },
    select: { nome: true, mimeType: true, conteudo: true }
  });
  if (!anexo) throw new ContratoError("Anexo não encontrado.");
  return anexo;
}
