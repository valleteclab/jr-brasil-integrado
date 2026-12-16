"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ContratoDetalhe, ContratoResumo, StatusContrato } from "@/domains/contratos/contratos-use-cases";

/**
 * CONTRATOS (licitações) — cadastro, vencimentos e execução: valor atualizado pelos aditivos,
 * empenhado, faturado pelas notas vinculadas, recebido e saldos. Lógica em
 * src/domains/contratos/contratos-use-cases.ts; aqui só a apresentação.
 */

type Opcao = { id: string; nome: string; documento: string };

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR") : "—");

const STATUS_PILL: Record<StatusContrato, { cls: string; label: string }> = {
  VIGENTE: { cls: "success", label: "vigente" },
  VENCENDO: { cls: "warn", label: "vencendo" },
  VENCIDO: { cls: "danger", label: "vencido" },
  SEM_VIGENCIA: { cls: "mute", label: "sem vigência" },
  ENCERRADO: { cls: "mute", label: "encerrado" }
};

const TIPOS_OBJETO = [
  { value: "SERVICO", label: "Serviço" },
  { value: "FORNECIMENTO", label: "Fornecimento (produtos)" },
  { value: "OBRA", label: "Obra / engenharia" }
];

const MODALIDADES = [
  { value: "", label: "— não informada —" },
  { value: "PREGAO_ELETRONICO", label: "Pregão eletrônico" },
  { value: "PREGAO_PRESENCIAL", label: "Pregão presencial" },
  { value: "CONCORRENCIA", label: "Concorrência" },
  { value: "TOMADA_PRECOS", label: "Tomada de preços" },
  { value: "CONVITE", label: "Convite" },
  { value: "DISPENSA", label: "Dispensa" },
  { value: "INEXIGIBILIDADE", label: "Inexigibilidade" },
  { value: "ADESAO_ATA", label: "Adesão a ata de registro de preços" },
  { value: "CHAMAMENTO", label: "Chamamento / credenciamento" },
  { value: "OUTRA", label: "Outra" }
];
const MODALIDADE_LABEL = Object.fromEntries(MODALIDADES.map((m) => [m.value, m.label]));

const TIPOS_ADITIVO = [
  { value: "PRAZO", label: "Prazo (prorrogação)" },
  { value: "VALOR", label: "Valor (acréscimo)" },
  { value: "PRAZO_VALOR", label: "Prazo e valor" },
  { value: "SUPRESSAO", label: "Supressão (redução)" },
  { value: "REAJUSTE", label: "Reajuste / repactuação" },
  { value: "APOSTILAMENTO", label: "Apostilamento" },
  { value: "OUTRO", label: "Outro" }
];

const TIPOS_ANEXO = [
  { value: "CONTRATO", label: "Contrato" },
  { value: "ADITIVO", label: "Termo aditivo" },
  { value: "EMPENHO", label: "Nota de empenho" },
  { value: "EDITAL", label: "Edital / termo de referência" },
  { value: "ATA", label: "Ata de registro de preços" },
  { value: "OUTRO", label: "Outro" }
];

const FORM_VAZIO = {
  numero: "",
  descricao: "",
  tipoObjeto: "SERVICO",
  clienteId: "",
  contratante: "",
  documento: "",
  modalidade: "TOTAL",
  modalidadeLicitacao: "",
  numeroLicitacao: "",
  numeroProcesso: "",
  valorGlobal: "",
  dataAssinatura: "",
  vigenciaInicio: "",
  vigenciaFim: "",
  gestorContrato: "",
  avisoDiasAntes: "60",
  observacoes: "",
  ativo: true
};
type Form = typeof FORM_VAZIO;

type Filtro = "ativos" | "alerta" | "todos";

async function chamar<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data;
}

export function ContratosWorkspace({ contratos, clientes, whatsappAviso }: { contratos: ContratoResumo[]; clientes: Opcao[]; whatsappAviso: string | null }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>("ativos");
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [detalhe, setDetalhe] = useState<ContratoDetalhe | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [avisos, setAvisos] = useState(false);
  const [whats, setWhats] = useState(whatsappAviso ?? "");

  async function salvarAvisos() {
    setBusy(true);
    setErro("");
    try {
      const r = await chamar<{ config: { whatsappTelefone: string | null } }>("/api/erp/contratos/config", { method: "PUT", body: JSON.stringify({ whatsappTelefone: whats }) });
      setWhats(r.config.whatsappTelefone ?? "");
      setOk(r.config.whatsappTelefone ? "Avisos de vencimento também irão para o WhatsApp." : "Avisos de vencimento só no sino do ERP.");
      setAvisos(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  const ativos = contratos.filter((c) => c.ativo);
  const kpis = {
    ativos: ativos.length,
    contratado: ativos.reduce((s, c) => s + c.valorAtualizado, 0),
    faturado: ativos.reduce((s, c) => s + c.faturado, 0),
    saldo: ativos.reduce((s, c) => s + Math.max(0, c.saldoContrato), 0),
    aReceber: contratos.reduce((s, c) => s + c.aReceber, 0),
    alerta: ativos.filter((c) => c.status === "VENCENDO" || c.status === "VENCIDO").length
  };

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return contratos.filter((c) => {
      if (filtro === "ativos" && !c.ativo) return false;
      if (filtro === "alerta" && !(c.ativo && (c.status === "VENCENDO" || c.status === "VENCIDO" || c.alertas.length > 0))) return false;
      if (!q) return true;
      return [c.numero, c.descricao, c.contratante, c.numeroLicitacao, c.numeroProcesso].some((v) => v?.toLowerCase().includes(q));
    });
  }, [contratos, filtro, busca]);

  function novo() {
    setEditandoId(null);
    setForm({ ...FORM_VAZIO });
    setOk("");
    setErro("");
  }

  function editar(c: ContratoResumo) {
    setEditandoId(c.id);
    setForm({
      numero: c.numero,
      descricao: c.descricao ?? "",
      tipoObjeto: c.tipoObjeto,
      clienteId: c.clienteId ?? "",
      contratante: c.clienteId ? "" : c.contratante ?? "",
      documento: c.clienteId ? "" : c.documento ?? "",
      modalidade: c.modalidade,
      modalidadeLicitacao: c.modalidadeLicitacao ?? "",
      numeroLicitacao: c.numeroLicitacao ?? "",
      numeroProcesso: c.numeroProcesso ?? "",
      valorGlobal: c.valorGlobal ? String(c.valorGlobal) : "",
      dataAssinatura: c.dataAssinatura ?? "",
      vigenciaInicio: c.vigenciaInicio ?? "",
      vigenciaFim: c.vigenciaFim ?? "",
      gestorContrato: c.gestorContrato ?? "",
      avisoDiasAntes: String(c.avisoDiasAntes),
      observacoes: c.observacoes ?? "",
      ativo: c.ativo
    });
    setOk("");
    setErro("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function salvar() {
    if (!form) return;
    setBusy(true);
    setErro("");
    try {
      const body = JSON.stringify({ ...form, valorGlobal: form.valorGlobal === "" ? null : Number(form.valorGlobal), avisoDiasAntes: Number(form.avisoDiasAntes || 60) });
      const r = await chamar<{ contrato: ContratoResumo }>(editandoId ? `/api/erp/contratos/${editandoId}` : "/api/erp/contratos", {
        method: editandoId ? "PUT" : "POST",
        body
      });
      setOk(`Contrato ${r.contrato.numero} salvo.`);
      setForm(null);
      setEditandoId(null);
      router.refresh();
      if (detalhe?.id === r.contrato.id) await abrir(r.contrato.id);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function abrir(id: string) {
    setBusy(true);
    setErro("");
    try {
      const r = await chamar<{ contrato: ContratoDetalhe }>(`/api/erp/contratos/${id}`);
      setDetalhe(r.contrato);
      setTimeout(() => document.getElementById("contrato-detalhe")?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao abrir o contrato.");
    } finally {
      setBusy(false);
    }
  }

  async function aposAlterar(msg: string) {
    setOk(msg);
    router.refresh();
    if (detalhe) await abrir(detalhe.id);
  }

  return (
    <section>
      <div className="kpi-row">
        <div className="kpi"><div className="l">Contratos ativos</div><div className="v">{kpis.ativos}</div></div>
        <div className="kpi"><div className="l">Valor contratado</div><div className="v">{brl(kpis.contratado)}</div><div className="d flat">com aditivos</div></div>
        <div className="kpi"><div className="l">Faturado (notas)</div><div className="v">{brl(kpis.faturado)}</div></div>
        <div className="kpi"><div className="l">Saldo a faturar</div><div className="v">{brl(kpis.saldo)}</div></div>
        <div className="kpi"><div className="l">A receber</div><div className="v">{brl(kpis.aReceber)}</div></div>
        <div className="kpi"><div className="l">Vencendo / vencidos</div><div className="v" style={{ color: kpis.alerta ? "var(--erp-danger)" : undefined }}>{kpis.alerta}</div></div>
      </div>

      <div className="erp-toolbar" style={{ marginTop: 16 }}>
        <nav className="tabs" style={{ borderBottom: 0 }}>
          <button type="button" className={filtro === "ativos" ? "active" : ""} onClick={() => setFiltro("ativos")}>Ativos</button>
          <button type="button" className={filtro === "alerta" ? "active" : ""} onClick={() => setFiltro("alerta")}>Com alerta</button>
          <button type="button" className={filtro === "todos" ? "active" : ""} onClick={() => setFiltro("todos")}>Todos</button>
        </nav>
        <input placeholder="Buscar nº, objeto, órgão, licitação…" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ minWidth: 260 }} />
        <div className="grow" />
        <button type="button" className="btn-erp ghost sm" onClick={() => setAvisos((v) => !v)} title="Para onde vai o aviso de vencimento">
          🔔 Avisos{whats ? " · WhatsApp" : ""}
        </button>
        <button type="button" className="btn-erp primary sm" onClick={() => (form ? setForm(null) : novo())}>
          {form ? "Fechar formulário" : "+ Novo contrato"}
        </button>
      </div>

      {erro && <div className="alert danger"><span className="lead">Erro:</span><span>{erro}</span></div>}
      {ok && <div className="alert success"><span className="lead">OK:</span><span>{ok}</span></div>}

      {avisos && (
        <div className="erp-card" style={{ marginBottom: 16 }}>
          <div className="erp-card-head"><h3>Aviso de vencimento</h3></div>
          <div style={{ padding: "0 16px 16px" }}>
            <p style={{ marginTop: 0 }}>
              Cada contrato avisa no sino do ERP (quem tem acesso ao fiscal) quando entra no prazo de aviso dele, a 30, 15 e 7 dias,
              no dia do vencimento e depois de vencido. Informe um WhatsApp para receber também por lá.
            </p>
            <div className="erp-form" style={{ padding: 0 }}>
              <label>
                WhatsApp (com DDD)
                <input value={whats} onChange={(e) => setWhats(e.target.value)} placeholder="Ex.: 71 99999-8888 (vazio = só o sino)" />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
              <button type="button" className="btn-erp ghost sm" disabled={busy} onClick={() => setAvisos(false)}>Cancelar</button>
              <button type="button" className="btn-erp primary sm" disabled={busy} onClick={salvarAvisos}>Salvar</button>
            </div>
          </div>
        </div>
      )}

      {form && (
        <ContratoForm form={form} setForm={setForm} clientes={clientes} editando={Boolean(editandoId)} busy={busy} onSalvar={salvar} onCancelar={() => setForm(null)} />
      )}

      <div className="erp-table-wrap">
        <table className="erp-table">
          <thead>
            <tr>
              <th>Contrato</th><th>Órgão / contratante</th><th>Vigência</th><th className="num">Valor atualizado</th>
              <th className="num">Faturado</th><th className="num">Saldo</th><th className="num">Saldo empenho</th><th>Situação</th><th className="actions">Ações</th>
            </tr>
          </thead>
          <tbody>
            {visiveis.length === 0 && (
              <tr><td colSpan={9} className="table-note">{contratos.length === 0 ? "Nenhum contrato cadastrado. Clique em “+ Novo contrato”." : "Nenhum contrato neste filtro."}</td></tr>
            )}
            {visiveis.map((c) => (
              <tr key={c.id} style={{ cursor: "pointer" }} onClick={() => abrir(c.id)} title="Ver aditivos, empenhos e notas">
                <td>
                  <strong>{c.numero}</strong>
                  <small className="block-muted">
                    {c.descricao ?? "sem objeto"}
                    {c.modalidadeLicitacao ? ` · ${MODALIDADE_LABEL[c.modalidadeLicitacao] ?? c.modalidadeLicitacao}${c.numeroLicitacao ? ` ${c.numeroLicitacao}` : ""}` : ""}
                  </small>
                </td>
                <td>{c.contratante ?? "—"}</td>
                <td>
                  {c.vigenciaFimAtual ? `até ${dataBr(c.vigenciaFimAtual)}` : "—"}
                  {c.ativo && c.diasParaVencer !== null && (
                    <small className="block-muted" style={{ color: c.diasParaVencer < 0 ? "var(--erp-danger)" : c.status === "VENCENDO" ? "#b26a00" : undefined }}>
                      {c.diasParaVencer < 0 ? `venceu há ${-c.diasParaVencer} dia(s)` : `faltam ${c.diasParaVencer} dia(s)`}
                    </small>
                  )}
                </td>
                <td className="num" style={{ whiteSpace: "nowrap" }}>{c.valorAtualizado ? brl(c.valorAtualizado) : "—"}</td>
                <td className="num">
                  {brl(c.faturado)}
                  <small className="block-muted">{c.notasEmitidas} nota(s){c.valorAtualizado ? ` · ${c.percentualExecutado.toLocaleString("pt-BR")}%` : ""}</small>
                </td>
                <td className="num" style={{ whiteSpace: "nowrap" }}><strong style={{ color: c.saldoContrato < 0 ? "var(--erp-danger)" : undefined }}>{c.valorAtualizado ? brl(c.saldoContrato) : "—"}</strong></td>
                <td className="num" style={{ whiteSpace: "nowrap", color: c.empenhado && c.saldoEmpenho < 0 ? "var(--erp-danger)" : undefined }}>{c.empenhado ? brl(c.saldoEmpenho) : "—"}</td>
                <td>
                  <span className={`pill ${STATUS_PILL[c.status].cls}`}><span className="dot" />{STATUS_PILL[c.status].label}</span>
                  {c.alertas.length > 0 && <small className="block-muted" style={{ color: "var(--erp-danger)" }} title={c.alertas.join("\n")}>⚠ {c.alertas.length} alerta(s)</small>}
                </td>
                <td className="actions" onClick={(ev) => ev.stopPropagation()}>
                  <button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => abrir(c.id)}>Abrir</button>
                  <button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => editar(c)}>Editar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detalhe && (
        <DetalheContrato
          key={detalhe.id}
          contrato={detalhe}
          onFechar={() => setDetalhe(null)}
          onEditar={() => editar(detalhe)}
          onAlterado={aposAlterar}
          onErro={setErro}
        />
      )}
    </section>
  );
}

function ContratoForm({
  form,
  setForm,
  clientes,
  editando,
  busy,
  onSalvar,
  onCancelar
}: {
  form: Form;
  setForm: (f: Form) => void;
  clientes: Opcao[];
  editando: boolean;
  busy: boolean;
  onSalvar: () => void;
  onCancelar: () => void;
}) {
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  return (
    <div className="erp-card" style={{ marginBottom: 16 }}>
      <div className="erp-card-head"><h3>{editando ? `Editar contrato ${form.numero}` : "Novo contrato"}</h3></div>
      <div className="erp-form">
        <label>
          Nº do contrato <span className="required">*</span>
          <input value={form.numero} onChange={(e) => set("numero", e.target.value)} placeholder="Ex.: 006/2026" />
        </label>
        <label>
          Tipo do objeto
          <select value={form.tipoObjeto} onChange={(e) => set("tipoObjeto", e.target.value)}>
            {TIPOS_OBJETO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        {form.tipoObjeto === "OBRA" && (
          <label>
            Modalidade da empreitada
            <select value={form.modalidade} onChange={(e) => set("modalidade", e.target.value)} title="Define 8% ou 32% na apuração do Lucro Presumido">
              <option value="TOTAL">Empreitada total (com material)</option>
              <option value="PARCIAL">Empreitada parcial</option>
              <option value="ADMINISTRACAO">Administração</option>
            </select>
          </label>
        )}
        <label className="full">
          Objeto do contrato
          <input value={form.descricao} onChange={(e) => set("descricao", e.target.value)} placeholder="Ex.: Manutenção preventiva e corretiva dos equipamentos de TI" />
        </label>
        <label>
          Órgão contratante (cliente)
          <select value={form.clienteId} onChange={(e) => set("clienteId", e.target.value)}>
            <option value="">— não cadastrado / digitar —</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        {!form.clienteId && (
          <>
            <label>
              Contratante
              <input value={form.contratante} onChange={(e) => set("contratante", e.target.value)} placeholder="Ex.: Prefeitura Municipal de …" />
            </label>
            <label>
              CNPJ do contratante
              <input value={form.documento} onChange={(e) => set("documento", e.target.value)} title="Usado para sugerir as notas emitidas para este órgão" />
            </label>
          </>
        )}
        <label>
          Modalidade da licitação
          <select value={form.modalidadeLicitacao} onChange={(e) => set("modalidadeLicitacao", e.target.value)}>
            {MODALIDADES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
        <label>
          Nº da licitação / pregão
          <input value={form.numeroLicitacao} onChange={(e) => set("numeroLicitacao", e.target.value)} placeholder="Ex.: PE 012/2026" />
        </label>
        <label>
          Nº do processo
          <input value={form.numeroProcesso} onChange={(e) => set("numeroProcesso", e.target.value)} />
        </label>
        <label>
          Valor global (original)
          <input type="number" min="0" step="0.01" value={form.valorGlobal} onChange={(e) => set("valorGlobal", e.target.value)} />
        </label>
        <label>
          Data de assinatura
          <input type="date" value={form.dataAssinatura} onChange={(e) => set("dataAssinatura", e.target.value)} />
        </label>
        <label>
          Início da vigência
          <input type="date" value={form.vigenciaInicio} onChange={(e) => set("vigenciaInicio", e.target.value)} />
        </label>
        <label>
          Fim da vigência (original)
          <input type="date" value={form.vigenciaFim} onChange={(e) => set("vigenciaFim", e.target.value)} title="Prorrogações entram como aditivo de prazo" />
        </label>
        <label>
          Avisar quantos dias antes
          <input type="number" min="0" max="365" value={form.avisoDiasAntes} onChange={(e) => set("avisoDiasAntes", e.target.value)} />
        </label>
        <label>
          Gestor / fiscal do contrato
          <input value={form.gestorContrato} onChange={(e) => set("gestorContrato", e.target.value)} placeholder="Nome, telefone, e-mail" />
        </label>
        <label className="full">
          Observações
          <input value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} placeholder="Garantia contratual, condições de pagamento, reajuste…" />
        </label>
        {editando && (
          <label>
            <span><input type="checkbox" checked={!form.ativo} onChange={(e) => set("ativo", !e.target.checked)} /> Contrato encerrado</span>
          </label>
        )}
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", padding: "0 16px 16px" }}>
        <button type="button" className="btn-erp ghost sm" disabled={busy} onClick={onCancelar}>Cancelar</button>
        <button type="button" className="btn-erp primary sm" disabled={busy} onClick={onSalvar}>{busy ? "Salvando…" : "Salvar contrato"}</button>
      </div>
    </div>
  );
}

function DetalheContrato({
  contrato: c,
  onFechar,
  onEditar,
  onAlterado,
  onErro
}: {
  contrato: ContratoDetalhe;
  onFechar: () => void;
  onEditar: () => void;
  onAlterado: (msg: string) => Promise<void>;
  onErro: (msg: string) => void;
}) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [aba, setAba] = useState<"notas" | "aditivos" | "empenhos" | "documentos">("notas");
  const [tipoDocumento, setTipoDocumento] = useState("CONTRATO");
  const [busy, setBusy] = useState(false);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const [aditivo, setAditivo] = useState({ numero: "", tipo: "PRAZO", dataAssinatura: hoje, valor: "", novaVigenciaFim: "", descricao: "" });
  const [empenho, setEmpenho] = useState({ numero: "", data: hoje, valor: "", descricao: "" });

  async function executar(fn: () => Promise<string>) {
    setBusy(true);
    onErro("");
    try {
      const msg = await fn();
      await onAlterado(msg);
    } catch (e) {
      onErro(e instanceof Error ? e.message : "Falha na operação.");
    } finally {
      setBusy(false);
    }
  }

  const vincular = (ids: string[], vincularNotas: boolean) =>
    executar(async () => {
      const r = await chamar<{ alteradas: number }>(`/api/erp/contratos/${c.id}/notas`, { method: "POST", body: JSON.stringify({ notaIds: ids, vincular: vincularNotas }) });
      setSelecionadas([]);
      return vincularNotas ? `${r.alteradas} nota(s) vinculada(s) ao contrato ${c.numero}.` : `${r.alteradas} nota(s) desvinculada(s).`;
    });

  const excluir = (tipo: "aditivo" | "empenho" | "anexo", id: string) => {
    if (!window.confirm(`Excluir este ${tipo}?`)) return;
    void executar(async () => {
      await chamar(`/api/erp/contratos/${c.id}/itens/${id}?tipo=${tipo}`, { method: "DELETE" });
      return tipo === "aditivo" ? "Aditivo excluído." : tipo === "empenho" ? "Empenho excluído." : "Anexo excluído.";
    });
  };

  const enviarArquivos = (arquivos: FileList | null) => {
    if (!arquivos?.length) return;
    const lista = Array.from(arquivos);
    void executar(async () => {
      for (const arquivo of lista) {
        if (arquivo.size > 10 * 1024 * 1024) throw new Error(`${arquivo.name}: acima de 10 MB.`);
        const fd = new FormData();
        fd.append("file", arquivo);
        fd.append("tipoDocumento", tipoDocumento);
        const res = await fetch(`/api/erp/contratos/${c.id}/anexos`, { method: "POST", body: fd });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(`${arquivo.name}: ${data.error || "não foi possível anexar."}`);
      }
      return lista.length > 1 ? `${lista.length} arquivos anexados.` : "Arquivo anexado.";
    });
  };

  const pedeData = aditivo.tipo === "PRAZO" || aditivo.tipo === "PRAZO_VALOR";
  const pedeValor = aditivo.tipo !== "PRAZO";

  return (
    <div className="erp-card" id="contrato-detalhe" style={{ marginTop: 16 }}>
      <div className="erp-card-head" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <h3 style={{ flex: 1 }}>
          Contrato {c.numero} <span className={`pill ${STATUS_PILL[c.status].cls}`}><span className="dot" />{STATUS_PILL[c.status].label}</span>
        </h3>
        <button type="button" className="btn-erp ghost xs" onClick={onEditar}>Editar</button>
        <button type="button" className="btn-erp ghost xs" onClick={onFechar}>Fechar</button>
      </div>
      <div style={{ padding: "0 16px 16px" }}>
        <p style={{ margin: "0 0 12px" }}>
          <strong>{c.contratante ?? "Contratante não informado"}</strong>
          {c.descricao ? ` · ${c.descricao}` : ""}
          <small className="block-muted">
            {c.modalidadeLicitacao ? `${MODALIDADE_LABEL[c.modalidadeLicitacao] ?? c.modalidadeLicitacao} ${c.numeroLicitacao ?? ""} · ` : ""}
            {c.numeroProcesso ? `processo ${c.numeroProcesso} · ` : ""}
            assinado em {dataBr(c.dataAssinatura)} · vigência {dataBr(c.vigenciaInicio)} a {dataBr(c.vigenciaFimAtual)}
            {c.vigenciaFim && c.vigenciaFimAtual !== c.vigenciaFim ? ` (original ${dataBr(c.vigenciaFim)})` : ""}
            {c.gestorContrato ? ` · gestor: ${c.gestorContrato}` : ""}
          </small>
        </p>
        {c.alertas.map((a) => (
          <div key={a} className="alert warn" style={{ marginBottom: 8 }}><span className="lead">Atenção:</span><span>{a}</span></div>
        ))}
        <div className="kpi-row">
          <div className="kpi"><div className="l">Valor atualizado</div><div className="v">{brl(c.valorAtualizado)}</div><div className="d flat">original {brl(c.valorGlobal)} {c.valorAditivos ? `· aditivos ${brl(c.valorAditivos)}` : ""}</div></div>
          <div className="kpi"><div className="l">Empenhado</div><div className="v">{brl(c.empenhado)}</div><div className={`d ${c.saldoEmpenho < 0 ? "down" : "flat"}`}>saldo de empenho {brl(c.saldoEmpenho)}</div></div>
          <div className="kpi"><div className="l">Faturado</div><div className="v">{brl(c.faturado)}</div><div className="d flat">{c.notasEmitidas} nota(s) · {c.percentualExecutado.toLocaleString("pt-BR")}% executado</div></div>
          <div className="kpi"><div className="l">Saldo a faturar</div><div className="v">{brl(c.saldoContrato)}</div></div>
          <div className="kpi"><div className="l">Recebido</div><div className="v">{brl(c.recebido)}</div><div className={`d ${c.aReceber > 0 ? "down" : "flat"}`}>a receber {brl(c.aReceber)}</div></div>
        </div>

        <nav className="tabs" style={{ marginTop: 16 }}>
          <button type="button" className={aba === "notas" ? "active" : ""} onClick={() => setAba("notas")}>Notas emitidas ({c.notas.length})</button>
          <button type="button" className={aba === "aditivos" ? "active" : ""} onClick={() => setAba("aditivos")}>Aditivos ({c.aditivos.length})</button>
          <button type="button" className={aba === "empenhos" ? "active" : ""} onClick={() => setAba("empenhos")}>Empenhos ({c.empenhos.length})</button>
          <button type="button" className={aba === "documentos" ? "active" : ""} onClick={() => setAba("documentos")}>Documentos ({c.anexos.length})</button>
        </nav>

        {aba === "notas" && (
          <>
            <table className="erp-table" style={{ marginTop: 8 }}>
              <thead><tr><th>Nota</th><th>Emissão</th><th>Situação</th><th className="num">Valor</th><th className="num">Líquido</th><th className="num">Recebido</th><th className="actions" /></tr></thead>
              <tbody>
                {c.notas.length === 0 && <tr><td colSpan={7} className="table-note">Nenhuma nota vinculada. Vincule abaixo as notas já emitidas para este contrato.</td></tr>}
                {c.notas.map((n) => (
                  <tr key={n.id} style={{ opacity: n.status === "AUTORIZADA" ? 1 : 0.55 }}>
                    <td>{n.modelo === "NFSE" ? "NFS-e" : n.modelo === "NFCE" ? "NFC-e" : "NF-e"} {n.numero ?? "—"}</td>
                    <td>{dataBr(n.emitidaEm)}</td>
                    <td>{n.status.toLowerCase()}{n.status !== "AUTORIZADA" ? " (não conta)" : ""}</td>
                    <td className="num">{brl(n.total)}</td>
                    <td className="num">{brl(n.valorLiquido)}</td>
                    <td className="num">{brl(n.recebido)}</td>
                    <td className="actions"><button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => vincular([n.id], false)}>Desvincular</button></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h4 style={{ margin: "16px 0 6px" }}>Notas deste órgão ainda sem contrato</h4>
            {c.sugestoes.length === 0 ? (
              <p className="table-note">{c.clienteId || c.documento ? "Nenhuma nota autorizada pendente de vínculo para este contratante." : "Informe o cliente ou o CNPJ do contratante para o sistema sugerir as notas."}</p>
            ) : (
              <>
                <table className="erp-table">
                  <thead><tr><th style={{ width: 28 }}><input type="checkbox" checked={selecionadas.length === c.sugestoes.length} onChange={(e) => setSelecionadas(e.target.checked ? c.sugestoes.map((n) => n.id) : [])} /></th><th>Nota</th><th>Emissão</th><th>Destinatário</th><th className="num">Valor</th></tr></thead>
                  <tbody>
                    {c.sugestoes.map((n) => (
                      <tr key={n.id}>
                        <td><input type="checkbox" checked={selecionadas.includes(n.id)} onChange={(e) => setSelecionadas((s) => (e.target.checked ? [...s, n.id] : s.filter((x) => x !== n.id)))} /></td>
                        <td>{n.modelo === "NFSE" ? "NFS-e" : "NF-e"} {n.numero ?? "—"}</td>
                        <td>{dataBr(n.emitidaEm)}</td>
                        <td>{n.destinatario ?? "—"}</td>
                        <td className="num">{brl(n.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                  <button type="button" className="btn-erp primary sm" disabled={busy || selecionadas.length === 0} onClick={() => vincular(selecionadas, true)}>
                    Vincular {selecionadas.length || ""} nota(s) ao contrato
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {aba === "aditivos" && (
          <>
            <table className="erp-table" style={{ marginTop: 8 }}>
              <thead><tr><th>Aditivo</th><th>Tipo</th><th>Assinatura</th><th className="num">Valor</th><th>Nova vigência</th><th>Descrição</th><th className="actions" /></tr></thead>
              <tbody>
                {c.aditivos.length === 0 && <tr><td colSpan={7} className="table-note">Nenhum aditivo.</td></tr>}
                {c.aditivos.map((a) => (
                  <tr key={a.id}>
                    <td>{a.numero}</td>
                    <td>{TIPOS_ADITIVO.find((t) => t.value === a.tipo)?.label ?? a.tipo}</td>
                    <td>{dataBr(a.dataAssinatura)}</td>
                    <td className="num">{a.valor ? brl(a.valor) : "—"}</td>
                    <td>{dataBr(a.novaVigenciaFim)}</td>
                    <td>{a.descricao ?? ""}</td>
                    <td className="actions"><button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => excluir("aditivo", a.id)}>Excluir</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="erp-form" style={{ marginTop: 8 }}>
              <label>Nº do aditivo<input value={aditivo.numero} onChange={(e) => setAditivo({ ...aditivo, numero: e.target.value })} placeholder="Ex.: 1º Termo Aditivo" /></label>
              <label>Tipo<select value={aditivo.tipo} onChange={(e) => setAditivo({ ...aditivo, tipo: e.target.value })}>{TIPOS_ADITIVO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
              <label>Assinatura<input type="date" value={aditivo.dataAssinatura} onChange={(e) => setAditivo({ ...aditivo, dataAssinatura: e.target.value })} /></label>
              {pedeValor && <label>Valor{aditivo.tipo === "SUPRESSAO" ? " suprimido" : ""}<input type="number" step="0.01" value={aditivo.valor} onChange={(e) => setAditivo({ ...aditivo, valor: e.target.value })} /></label>}
              {pedeData && <label>Nova data de fim<input type="date" value={aditivo.novaVigenciaFim} onChange={(e) => setAditivo({ ...aditivo, novaVigenciaFim: e.target.value })} /></label>}
              <label className="full">Descrição<input value={aditivo.descricao} onChange={(e) => setAditivo({ ...aditivo, descricao: e.target.value })} /></label>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-erp primary sm"
                disabled={busy}
                onClick={() =>
                  executar(async () => {
                    await chamar(`/api/erp/contratos/${c.id}/aditivos`, {
                      method: "POST",
                      body: JSON.stringify({ ...aditivo, valor: pedeValor && aditivo.valor ? Number(aditivo.valor) : 0, novaVigenciaFim: pedeData ? aditivo.novaVigenciaFim : null })
                    });
                    setAditivo({ numero: "", tipo: "PRAZO", dataAssinatura: hoje, valor: "", novaVigenciaFim: "", descricao: "" });
                    return "Aditivo registrado.";
                  })
                }
              >
                Registrar aditivo
              </button>
            </div>
          </>
        )}

        {aba === "documentos" && (
          <>
            <table className="erp-table" style={{ marginTop: 8 }}>
              <thead><tr><th>Documento</th><th>Tipo</th><th>Enviado em</th><th className="num">Tamanho</th><th className="actions" /></tr></thead>
              <tbody>
                {c.anexos.length === 0 && <tr><td colSpan={5} className="table-note">Nenhum documento. Anexe o PDF do contrato, dos aditivos, dos empenhos ou do edital.</td></tr>}
                {c.anexos.map((a) => (
                  <tr key={a.id}>
                    <td><a href={`/api/erp/contratos/${c.id}/anexos/${a.id}`} target="_blank" rel="noreferrer">{a.mimeType === "application/pdf" ? "📄" : "🖼"} {a.nome}</a></td>
                    <td>{TIPOS_ANEXO.find((t) => t.value === a.tipoDocumento)?.label ?? a.tipoDocumento}</td>
                    <td>{new Date(a.criadoEm).toLocaleDateString("pt-BR")}</td>
                    <td className="num">{a.tamanho >= 1024 * 1024 ? `${(a.tamanho / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(a.tamanho / 1024))} KB`}</td>
                    <td className="actions">
                      <a className="btn-erp ghost xs" href={`/api/erp/contratos/${c.id}/anexos/${a.id}?download=1`}>Baixar</a>
                      <button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => excluir("anexo", a.id)}>Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="erp-form" style={{ marginTop: 8 }}>
              <label>
                Tipo do documento
                <select value={tipoDocumento} onChange={(e) => setTipoDocumento(e.target.value)}>
                  {TIPOS_ANEXO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>
              <label>
                Arquivo (PDF ou foto, até 10 MB)
                <input type="file" multiple accept="application/pdf,image/png,image/jpeg" disabled={busy} onChange={(e) => { enviarArquivos(e.target.files); e.target.value = ""; }} />
              </label>
            </div>
          </>
        )}

        {aba === "empenhos" && (
          <>
            <table className="erp-table" style={{ marginTop: 8 }}>
              <thead><tr><th>Empenho</th><th>Data</th><th className="num">Valor</th><th>Descrição</th><th className="actions" /></tr></thead>
              <tbody>
                {c.empenhos.length === 0 && <tr><td colSpan={5} className="table-note">Nenhum empenho registrado.</td></tr>}
                {c.empenhos.map((e) => (
                  <tr key={e.id}>
                    <td>{e.numero}</td>
                    <td>{dataBr(e.data)}</td>
                    <td className="num" style={{ color: e.valor < 0 ? "var(--erp-danger)" : undefined }}>{brl(e.valor)}</td>
                    <td>{e.descricao ?? ""}</td>
                    <td className="actions"><button type="button" className="btn-erp ghost xs" disabled={busy} onClick={() => excluir("empenho", e.id)}>Excluir</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="erp-form" style={{ marginTop: 8 }}>
              <label>Nº do empenho<input value={empenho.numero} onChange={(e) => setEmpenho({ ...empenho, numero: e.target.value })} placeholder="Ex.: 2026NE000123" /></label>
              <label>Data<input type="date" value={empenho.data} onChange={(e) => setEmpenho({ ...empenho, data: e.target.value })} /></label>
              <label>Valor (anulação: negativo)<input type="number" step="0.01" value={empenho.valor} onChange={(e) => setEmpenho({ ...empenho, valor: e.target.value })} /></label>
              <label className="full">Descrição<input value={empenho.descricao} onChange={(e) => setEmpenho({ ...empenho, descricao: e.target.value })} /></label>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn-erp primary sm"
                disabled={busy}
                onClick={() =>
                  executar(async () => {
                    await chamar(`/api/erp/contratos/${c.id}/empenhos`, { method: "POST", body: JSON.stringify({ ...empenho, valor: Number(empenho.valor) }) });
                    setEmpenho({ numero: "", data: hoje, valor: "", descricao: "" });
                    return "Empenho registrado.";
                  })
                }
              >
                Registrar empenho
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
