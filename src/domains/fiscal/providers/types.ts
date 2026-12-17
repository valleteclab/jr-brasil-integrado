import type { AmbienteFiscal, ModeloFiscal, ProvedorFiscal, RegimeTributario, StatusNotaFiscal } from "@prisma/client";
import type { ItemTaxResult, NormalizedFiscalDocument } from "../types";
import type { DocumentTaxTotals } from "../tax-engine";

export type ProviderEmitter = {
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual: string | null;
  inscricaoMunicipal: string | null;
  uf: string | null;
  codigoMunicipioIbge: string | null;
  regime: RegimeTributario;
  /**
   * Endereço/identificação do emitente para emissão DIRETA na SEFAZ (grupo `enderEmit`/`emit` do
   * leiaute NF-e 4.00). Provedores intermediários (ACBr/Focus) não precisam — usam o cadastro da
   * empresa no próprio provedor —, por isso são opcionais.
   */
  nomeFantasia?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  cep?: string | null;
  telefone?: string | null;
};

/** Tributos calculados de um item, na ordem do documento — para provedores de modo completo. */
export type ComputedItemTax = {
  numeroItem: number;
  cfop: string | null;
  taxes: ItemTaxResult;
};

export type ProviderContext = {
  ambiente: AmbienteFiscal;
  provedor: ProvedorFiscal;
  baseUrl: string | null;
  /** Token de API já descriptografado. Nunca persistir/logar. */
  token: string | null;
  cscId: string | null;
  cscToken: string | null;
  /** NFC-e (SEFAZ direto): identificador do CSC (cIdToken) e o CSC já descriptografado, do cadastro
   *  da empresa. Usados para o hash do QR Code (infNFeSupl). O CSC nunca é logado/persistido em claro. */
  nfceIdCsc?: string | null;
  nfceCsc?: string | null;
  /** Spedy: "COMPLETO" (padrao) ou "SIMPLIFICADO" (/orders). */
  emissionMode?: string | null;
  /** NFS-e: override do ambiente do município — true=nacional, false=padrão, null/undefined=auto. */
  nfseAmbienteNacional?: boolean | null;
  /** NFS-e/Reforma (NT 009): enviar o grupo IBSCBS no DPS (leiaute 1.01). Desligado = DPS 1.00 atual. */
  ibsCbsNfse?: boolean | null;
  /**
   * NFS-e: NÃO enviar a inscrição municipal do prestador no DPS. Municípios sem informações
   * complementares no CNC rejeitam a nota com IM (E0120).
   */
  nfseOmitirIm?: boolean | null;
  /**
   * Certificado digital A1 da empresa (.pfx já descriptografado, em memória) + senha. Necessário
   * para os provedores diretos: NACIONAL (assinar o DPS + mTLS na SEFIN) e SEFAZ (assinar a NF-e +
   * TLS-mútuo nos web services). Nunca logar/persistir em claro.
   */
  certificado?: { pfx: Buffer; senha: string } | null;
  /** Login do portal municipal de NFS-e (CENTI e afins) — vem do cadastro fiscal do tenant. */
  nfsePortal?: { usuario: string; senha: string } | null;
  /**
   * UF do emitente (sigla, ex.: "RS"). Necessária SÓ para o provedor SEFAZ — resolve a
   * autorizadora da NF-e (SVRS/própria) e compõe o cUF da chave de acesso.
   */
  ufEmitente?: string | null;
  /**
   * Logo da empresa (data URL base64) para o cabeçalho do documento auxiliar gerado por nós
   * (DANFSE da NFS-e nacional). Opcional — o documento é renderizado sem logo quando ausente.
   */
  logoDataUrl?: string | null;
};

export type EmitInput = {
  document: NormalizedFiscalDocument;
  emitter: ProviderEmitter;
  numero: number;
  totals: DocumentTaxTotals;
  total: number;
  /** Identificador da transação de origem (idempotência/rastreio no provedor). */
  integrationId?: string;
  /** Tributos calculados por item (modo completo de provedores externos). */
  computed: ComputedItemTax[];
};

export type EmitResult = {
  status: StatusNotaFiscal;
  numero?: string;
  /** NFS-e nacional: número oficial (nNFSe) atribuído pela SEFIN, distinto do nosso nDPS. */
  numeroNfse?: string;
  chaveAcesso?: string;
  protocolo?: string;
  reciboLote?: string;
  providerRef?: string;
  xml?: string;
  xmlUrl?: string;
  danfeUrl?: string;
  motivo?: string;
  /**
   * Ajuste de configuração que a emissão descobriu sozinha (ex.: o município rejeita a IM do
   * prestador). O caso de uso persiste para as próximas notas já saírem certas.
   */
  ajusteConfiguracao?: { nfseOmitirIm?: boolean };
};

export type CancelInput = {
  modelo: ModeloFiscal;
  chaveAcesso: string | null;
  providerRef: string | null;
  justificativa: string;
};

export type CancelResult = {
  status: "AUTORIZADO" | "REJEITADO" | "ERRO";
  protocolo?: string;
  motivo?: string;
};

export type CorrectionInput = {
  chaveAcesso: string | null;
  providerRef: string | null;
  sequencia: number;
  correcao: string;
};

export type CorrectionResult = {
  status: "AUTORIZADO" | "REJEITADO" | "ERRO";
  protocolo?: string;
  motivo?: string;
};

/**
 * Contrato único que todo provedor fiscal (interno, Focus NFe, NFe.io, PlugNotas,
 * Webmania...) deve implementar. A camada de emissão depende apenas desta interface,
 * então trocar de provedor é configuração — não mexe nas regras de negócio.
 */
export interface FiscalProvider {
  readonly id: ProvedorFiscal;
  emit(input: EmitInput, ctx: ProviderContext): Promise<EmitResult>;
  cancel(input: CancelInput, ctx: ProviderContext): Promise<CancelResult>;
  correct(input: CorrectionInput, ctx: ProviderContext): Promise<CorrectionResult>;
  queryStatus(chaveAcesso: string, ctx: ProviderContext): Promise<EmitResult>;
  /**
   * Verifica de forma leve se as credenciais autenticam no provedor (sem emitir nada).
   * Opcional — provedores que não suportam devolvem undefined e a UI informa isso.
   */
  testConnection?(ctx: ProviderContext): Promise<TestConnectionResult>;
  /**
   * Baixa o PDF (DANFE/DANFSE) ou o XML autorizado quando o provedor exige autenticação
   * (download server-side). Opcional — provedores com URLs públicas não precisam.
   */
  downloadDocument?(
    kind: "pdf" | "xml",
    /** status: situação atual da nota no ERP — cancelamento/substituição não mudam o XML autorizado. */
    ref: { providerRef: string; modelo: ModeloFiscal; status?: StatusNotaFiscal },
    ctx: ProviderContext
  ): Promise<{ ok: boolean; contentType: string; body: Buffer; filename: string; error?: string }>;
}

export type TestConnectionResult = {
  ok: boolean;
  message: string;
};
