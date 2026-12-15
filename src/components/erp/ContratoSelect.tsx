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
  const [contratos, setContratos] = useState<ContratoOpcao[] | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/api/erp/contratos")
      .then((r) => (r.ok ? r.json() : { contratos: [] }))
      .then((d: { contratos?: ContratoOpcao[] }) => {
        if (vivo) setContratos((d.contratos ?? []).filter((c) => c.ativo));
      })
      .catch(() => vivo && setContratos([]));
    return () => {
      vivo = false;
    };
  }, []);

  if (!contratos || contratos.length === 0) return null;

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
