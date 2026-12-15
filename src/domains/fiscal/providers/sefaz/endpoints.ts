/**
 * Tabela de autorizadoras da NF-e (modelo 55) por UF + endpoints dos web services 4.00.
 *
 * Diferente da NFS-e nacional (URL única na SEFIN), a NF-e é autorizada por UF: cada estado tem
 * sua SEFAZ ou delega para uma SEFAZ Virtual (SVRS/SVAN). Começamos pela SVRS, que cobre 16 UFs.
 * URLs verificadas no portal SVRS em jun/2026 (https://dfe-portal.svrs.rs.gov.br/Nfe/Servicos).
 * Demais autorizadoras (SP, MG, PR, RS, BA, GO, MT, MS, PE, AM) e contingência (SVC) entram depois.
 */
import type { AmbienteFiscal } from "@prisma/client";

export type SefazEndpoints = {
  autorizacao: string;
  retAutorizacao: string;
  consultaProtocolo: string;
  statusServico: string;
  inutilizacao: string;
  recepcaoEvento: string;
  consultaCadastro?: string;
};

/**
 * Endpoints do Ambiente Nacional (AN) — serviços NACIONAIS, não por UF.
 *
 * A Distribuição de DF-e (NFeDistribuicaoDFe) é centralizada no AN: a empresa baixa de um único
 * endereço todos os documentos de seu interesse (NF-e em que é destinatária, eventos, etc),
 * independentemente da UF emitente.
 */
export const AN_DISTRIBUICAO: Record<AmbienteFiscal, string> = {
  PRODUCAO: "https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx",
  HOMOLOGACAO: "https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx"
};

/**
 * RecepcaoEvento do AN — usado pela Manifestação do Destinatário (eventos cOrgao=91). A manifestação
 * NÃO vai ao RecepcaoEvento da UF; é recebida pelo Ambiente Nacional.
 */
export const AN_RECEPCAO_EVENTO: Record<AmbienteFiscal, string> = {
  PRODUCAO: "https://www.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx",
  HOMOLOGACAO: "https://hom1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx"
};

/** Código IBGE da UF (cUF) — usado na chave de acesso e nas consultas. */
export const CODIGO_UF: Record<string, string> = {
  RO: "11", AC: "12", AM: "13", RR: "14", PA: "15", AP: "16", TO: "17",
  MA: "21", PI: "22", CE: "23", RN: "24", PB: "25", PE: "26", AL: "27", SE: "28", BA: "29",
  MG: "31", ES: "32", RJ: "33", SP: "35",
  PR: "41", SC: "42", RS: "43",
  MS: "50", MT: "51", GO: "52", DF: "53"
};

const SVRS_PROD: SefazEndpoints = {
  autorizacao: "https://nfe.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  retAutorizacao: "https://nfe.svrs.rs.gov.br/ws/NfeRetAutorizacao/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://nfe.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  statusServico: "https://nfe.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
  inutilizacao: "https://nfe.svrs.rs.gov.br/ws/nfeinutilizacao/nfeinutilizacao4.asmx",
  recepcaoEvento: "https://nfe.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
  consultaCadastro: "https://cad.svrs.rs.gov.br/ws/cadconsultacadastro/cadconsultacadastro4.asmx"
};

const SVRS_HOM: SefazEndpoints = {
  autorizacao: "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  retAutorizacao: "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeRetAutorizacao/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  statusServico: "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
  inutilizacao: "https://nfe-homologacao.svrs.rs.gov.br/ws/nfeinutilizacao/nfeinutilizacao4.asmx",
  recepcaoEvento: "https://nfe-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx"
  // consultaCadastro não publicado para homologação no portal SVRS.
};

// BA (Bahia) — autorizadora PRÓPRIA (não usa SVRS/SVAN). Produção em nfe.sefaz.ba.gov.br,
// homologação em hnfe.sefaz.ba.gov.br. URLs verificadas no wsnfe_4.00_mod55 (referência sped-nfe).
const BA_PROD: SefazEndpoints = {
  autorizacao: "https://nfe.sefaz.ba.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx",
  retAutorizacao: "https://nfe.sefaz.ba.gov.br/webservices/NFeRetAutorizacao4/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://nfe.sefaz.ba.gov.br/webservices/NFeConsultaProtocolo4/NFeConsultaProtocolo4.asmx",
  statusServico: "https://nfe.sefaz.ba.gov.br/webservices/NFeStatusServico4/NFeStatusServico4.asmx",
  inutilizacao: "https://nfe.sefaz.ba.gov.br/webservices/NFeInutilizacao4/NFeInutilizacao4.asmx",
  recepcaoEvento: "https://nfe.sefaz.ba.gov.br/webservices/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx",
  consultaCadastro: "https://nfe.sefaz.ba.gov.br/webservices/CadConsultaCadastro4/CadConsultaCadastro4.asmx"
};

const BA_HOM: SefazEndpoints = {
  autorizacao: "https://hnfe.sefaz.ba.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx",
  retAutorizacao: "https://hnfe.sefaz.ba.gov.br/webservices/NFeRetAutorizacao4/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://hnfe.sefaz.ba.gov.br/webservices/NFeConsultaProtocolo4/NFeConsultaProtocolo4.asmx",
  statusServico: "https://hnfe.sefaz.ba.gov.br/webservices/NFeStatusServico4/NFeStatusServico4.asmx",
  inutilizacao: "https://hnfe.sefaz.ba.gov.br/webservices/NFeInutilizacao4/NFeInutilizacao4.asmx",
  recepcaoEvento: "https://hnfe.sefaz.ba.gov.br/webservices/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx",
  consultaCadastro: "https://hnfe.sefaz.ba.gov.br/webservices/CadConsultaCadastro4/CadConsultaCadastro4.asmx"
};


// GO (Goiás) — autorizadora PRÓPRIA. NF-e e NFC-e usam os MESMOS web services (confirmado no
// FAQ oficial da NFC-e/GO). Homologação verificada na página da Secretaria da Economia
// (Endereços da Versão 4.0); produção confirmada por sondagem mTLS (WSDL 200 em 2026-08-09).
const GO_PROD: SefazEndpoints = {
  autorizacao: "https://nfe.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
  retAutorizacao: "https://nfe.sefaz.go.gov.br/nfe/services/NFeRetAutorizacao4",
  consultaProtocolo: "https://nfe.sefaz.go.gov.br/nfe/services/NFeConsultaProtocolo4",
  statusServico: "https://nfe.sefaz.go.gov.br/nfe/services/NFeStatusServico4",
  inutilizacao: "https://nfe.sefaz.go.gov.br/nfe/services/NFeInutilizacao4",
  recepcaoEvento: "https://nfe.sefaz.go.gov.br/nfe/services/NFeRecepcaoEvento4",
  consultaCadastro: "https://nfe.sefaz.go.gov.br/nfe/services/CadConsultaCadastro4"
};

const GO_HOM: SefazEndpoints = {
  autorizacao: "https://homolog.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
  retAutorizacao: "https://homolog.sefaz.go.gov.br/nfe/services/NFeRetAutorizacao4",
  consultaProtocolo: "https://homolog.sefaz.go.gov.br/nfe/services/NFeConsultaProtocolo4",
  statusServico: "https://homolog.sefaz.go.gov.br/nfe/services/NFeStatusServico4",
  inutilizacao: "https://homolog.sefaz.go.gov.br/nfe/services/NFeInutilizacao4",
  recepcaoEvento: "https://homolog.sefaz.go.gov.br/nfe/services/NFeRecepcaoEvento4",
  consultaCadastro: "https://homolog.sefaz.go.gov.br/nfe/services/CadConsultaCadastro4"
};

/** UFs cuja NF-e é autorizada pela SVRS. */
const UF_SVRS = new Set([
  "AC", "AL", "AP", "CE", "DF", "ES", "PA", "PB", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"
]);

/** UFs com autorizadora PRÓPRIA já suportada (cada uma com seu conjunto de endpoints). */
const UF_PROPRIA: Record<string, { PRODUCAO: SefazEndpoints; HOMOLOGACAO: SefazEndpoints }> = {
  BA: { PRODUCAO: BA_PROD, HOMOLOGACAO: BA_HOM },
  GO: { PRODUCAO: GO_PROD, HOMOLOGACAO: GO_HOM }
};

/** Autorizadora (conjunto de endpoints) para a UF + ambiente. Lança se a UF ainda não é suportada. */
export function resolveSefazEndpoints(uf: string, ambiente: AmbienteFiscal): SefazEndpoints {
  const sigla = (uf ?? "").trim().toUpperCase();
  const propria = UF_PROPRIA[sigla];
  if (propria) {
    return ambiente === "PRODUCAO" ? propria.PRODUCAO : propria.HOMOLOGACAO;
  }
  if (UF_SVRS.has(sigla)) {
    return ambiente === "PRODUCAO" ? SVRS_PROD : SVRS_HOM;
  }
  const suportadas = [...Object.keys(UF_PROPRIA), ...UF_SVRS].sort().join(", ");
  throw new Error(
    `UF ${sigla || "(vazia)"} ainda não suportada pelo provedor SEFAZ (suportadas: ${suportadas}).`
  );
}

// --------------------------------------------------------------------------------------------------
// NFC-e (modelo 65) — autorizadoras por UF. ATENÇÃO: o autorizador da NFC-e NÃO é necessariamente o
// mesmo da NF-e 55. A BAHIA, por exemplo, tem autorizador PRÓPRIO para a 55 mas DELEGA a NFC-e à
// SVRS (host `nfce.svrs.rs.gov.br`, distinto do `nfe.svrs` da 55). Por isso uma tabela separada.
// --------------------------------------------------------------------------------------------------

const NFCE_SVRS_PROD: SefazEndpoints = {
  autorizacao: "https://nfce.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  retAutorizacao: "https://nfce.svrs.rs.gov.br/ws/NfeRetAutorizacao/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://nfce.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  statusServico: "https://nfce.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
  inutilizacao: "https://nfce.svrs.rs.gov.br/ws/nfeinutilizacao/nfeinutilizacao4.asmx",
  recepcaoEvento: "https://nfce.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx"
  // NFC-e não tem ConsultaCadastro.
};

const NFCE_SVRS_HOM: SefazEndpoints = {
  autorizacao: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  retAutorizacao: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeRetAutorizacao/NFeRetAutorizacao4.asmx",
  consultaProtocolo: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeConsulta/NfeConsulta4.asmx",
  statusServico: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeStatusServico/NfeStatusServico4.asmx",
  inutilizacao: "https://nfce-homologacao.svrs.rs.gov.br/ws/nfeinutilizacao/nfeinutilizacao4.asmx",
  recepcaoEvento: "https://nfce-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx"
};

/**
 * UFs cuja NFC-e é autorizada pela SVRS. Inclui a BA (própria na 55, SVRS na 65) e as 16 UFs SVRS da
 * 55 (também SVRS na 65). UFs com autorizador PRÓPRIO de NFC-e (ex.: SP, MG, PR, GO, MT, MS, PE, AM,
 * RS) entram sob demanda quando uma empresa daquela UF for cadastrada — nunca assumir URL não verificada.
 */
const UF_NFCE_SVRS = new Set<string>([...UF_SVRS, "BA"]);

/** UFs com autorizador PRÓPRIO de NFC-e que compartilham os web services da 55 (ex.: GO). */
const UF_NFCE_PROPRIA_MESMOS_WS = new Set(["GO"]);

/** Endpoints de NFC-e (modelo 65) para a UF + ambiente. Lança se a UF ainda não é suportada. */
export function resolveNfceEndpoints(uf: string, ambiente: AmbienteFiscal): SefazEndpoints {
  const sigla = (uf ?? "").trim().toUpperCase();
  if (UF_NFCE_PROPRIA_MESMOS_WS.has(sigla)) {
    return resolveSefazEndpoints(sigla, ambiente);
  }
  if (UF_NFCE_SVRS.has(sigla)) {
    return ambiente === "PRODUCAO" ? NFCE_SVRS_PROD : NFCE_SVRS_HOM;
  }
  throw new Error(
    `UF ${sigla || "(vazia)"} ainda não suportada para NFC-e (SVRS): ${[...UF_NFCE_SVRS].sort().join(", ")}.`
  );
}

// --------------------------------------------------------------------------------------------------
// Contingência SVC da NF-e 55 — Sefaz Virtual de Contingência, usada quando a autorizadora da UF cai.
// Cada UF tem a SUA SVC: SVC-RS (tpEmis 7) atende AM, BA, GO, MA, MS, MT, PE e PR; as demais UFs
// usam a SVC-AN (tpEmis 6), ainda não implementada. A SVC-RS fica no mesmo host da SVRS.
// Só aceita notas enquanto a SEFAZ de origem mantém a contingência ATIVADA (senão: cStat 114).
const UF_SVC_RS = new Set(["AM", "BA", "GO", "MA", "MS", "MT", "PE", "PR"]);

export function resolveSvcEndpoints(
  uf: string,
  ambiente: AmbienteFiscal
): { nome: "SVC-RS"; tpEmis: "7"; endpoints: SefazEndpoints } | null {
  const sigla = (uf ?? "").trim().toUpperCase();
  if (UF_SVC_RS.has(sigla)) {
    return { nome: "SVC-RS", tpEmis: "7", endpoints: ambiente === "PRODUCAO" ? SVRS_PROD : SVRS_HOM };
  }
  return null;
}

export function cUFFromUF(uf: string): string {
  const code = CODIGO_UF[(uf ?? "").trim().toUpperCase()];
  if (!code) throw new Error(`UF inválida para cUF: "${uf}".`);
  return code;
}

/** Cobertura atual por modelo (para o painel do admin) — derivada dos mapas reais. */
export function listCoberturaSefaz(): { nfe: string[]; nfceEndpoints: string[] } {
  return {
    nfe: [...Object.keys(UF_PROPRIA), ...UF_SVRS].sort(),
    nfceEndpoints: [...UF_NFCE_SVRS, ...UF_NFCE_PROPRIA_MESMOS_WS].sort()
  };
}
