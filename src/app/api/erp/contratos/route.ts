import { NextResponse } from "next/server";
import { escopoContratos, statusErroContrato } from "@/domains/contratos/contratos-guard";
import { listarContratos, salvarContrato, type SalvarContratoInput } from "@/domains/contratos/contratos-use-cases";

// Lista os contratos da empresa (licitações/órgãos e contratos de obra) com valor atualizado pelos
// aditivos, empenhado, faturado (notas autorizadas vinculadas), recebido, saldos, % executado,
// vigência atual, dias para vencer, situação (VIGENTE, VENCENDO, VENCIDO, ENCERRADO, SEM_VIGENCIA)
// e alertas. Vencidos e vencendo vêm primeiro. Somente leitura.
export async function GET() {
  try {
    const { scope } = await escopoContratos();
    return NextResponse.json({ contratos: await listarContratos(scope) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao listar os contratos.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}

// Cadastra um contrato. Campos: numero (obrigatório, único na empresa), descricao (objeto),
// tipoObjeto (OBRA | SERVICO | FORNECIMENTO), clienteId (órgão contratante cadastrado como cliente) ou
// contratante + documento (CNPJ), modalidade (empreitada: TOTAL | PARCIAL | ADMINISTRACAO, só obra),
// modalidadeLicitacao (PREGAO_ELETRONICO, PREGAO_PRESENCIAL, CONCORRENCIA, TOMADA_PRECOS, CONVITE,
// DISPENSA, INEXIGIBILIDADE, ADESAO_ATA, CHAMAMENTO, OUTRA), numeroLicitacao, numeroProcesso,
// valorGlobal, dataAssinatura, vigenciaInicio, vigenciaFim (AAAA-MM-DD), gestorContrato,
// avisoDiasAntes (padrão 60), observacoes.
export async function POST(request: Request) {
  try {
    const { scope, usuarioId } = await escopoContratos();
    const body = (await request.json().catch(() => ({}))) as SalvarContratoInput;
    const contrato = await salvarContrato(scope, { ...body, id: undefined }, usuarioId);
    return NextResponse.json({ contrato });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao cadastrar o contrato.";
    return NextResponse.json({ error: message }, { status: statusErroContrato(error) });
  }
}
