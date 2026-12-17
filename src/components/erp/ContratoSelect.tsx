"use client";

import { useEffect, useState } from "react";

/**
 * Seleção do contrato (licitação) na emissão de nota. Só aparece quando o módulo Contratos está
 * liberado para o cliente e há contrato ativo; os contratos do tomador/destinatário vêm primeiro.
 */

type ContratoOpcao = {
  id: string;
  numero: string;
  descricao: string | null;
  contratante: string | null;
  documento: string | null;
  clienteId: string | null;
  ativo: boolean;
  valorAtualizado: number;
  saldoContrato: number;
  saldoEmpenho: number;
  empenhado: number;
  status: string;
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ContratoSelect({
  value,
  onChange,
  clienteId,
  documento,
  valorNota
}: {
  value: string;
  onChange: (id: string) => void;
  clienteId?: string | null;
  documento?: string | null;
  valorNota?: number;
}) {
  // null = carregando ou módulo indisponível (desligado para o cliente / sem permissão): não mostra nada.
  const [contratos, setContratos] = useState<ContratoOpcao[] | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/api/erp/contratos")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { contratos?: ContratoOpcao[] } | null) => {
        if (vivo && d) setContratos((d.contratos ?? []).filter((c) => c.ativo));
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  if (!contratos) return null;
  // Módulo ligado mas sem contrato ativo: mostra o campo com o caminho para cadastrar, em vez de
  // sumir (parecia que a emissão não tinha a opção de contrato).
  if (contratos.length === 0) {
    return (
      <label className="full">
        Contrato / licitação (opcional)
        <select disabled value="">
          <option value="">Nenhum contrato ativo cadastrado</option>
        </select>
        <small className="block-muted">
          Para faturar em um contrato, cadastre-o antes em{" "}
          <a href="/erp/contratos" target="_blank" rel="noreferrer">Contratos / licitações</a> e volte para esta tela.
        </small>
      </label>
    );
  }

  const doc = (documento ?? "").replace(/\D/g, "");
  const doTomador = (c: ContratoOpcao) => Boolean((clienteId && c.clienteId === clienteId) || (doc && c.documento === doc));
  const ordenados = [...contratos].sort((a, b) => Number(doTomador(b)) - Number(doTomador(a)) || a.numero.localeCompare(b.numero));
  const escolhido = contratos.find((c) => c.id === value) ?? null;
  const passaSaldo = escolhido && valorNota && escolhido.valorAtualizado > 0 && valorNota > escolhido.saldoContrato;
  const passaEmpenho = escolhido && valorNota && escolhido.empenhado > 0 && valorNota > escolhido.saldoEmpenho;

  return (
    <label className="full">
      Contrato / licitação (opcional)
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— nota fora de contrato —</option>
        {ordenados.map((c) => (
          <option key={c.id} value={c.id}>
            {doTomador(c) ? "★ " : ""}
            {c.numero}
            {c.contratante ? ` · ${c.contratante}` : ""}
            {c.valorAtualizado ? ` · saldo ${brl(c.saldoContrato)}` : ""}
            {c.status === "VENCIDO" ? " · VENCIDO" : ""}
          </option>
        ))}
      </select>
      {escolhido && (
        <small className="block-muted" style={{ color: passaSaldo || passaEmpenho || escolhido.status === "VENCIDO" ? "var(--erp-danger)" : undefined }}>
          {escolhido.descricao ?? "Contrato selecionado"}
          {escolhido.empenhado ? ` · saldo de empenho ${brl(escolhido.saldoEmpenho)}` : ""}
          {passaSaldo ? " · esta nota passa do saldo do contrato" : ""}
          {passaEmpenho ? " · esta nota passa do saldo do empenho" : ""}
          {escolhido.status === "VENCIDO" ? " · vigência encerrada (falta aditivo de prazo)" : ""}
        </small>
      )}
    </label>
  );
}
