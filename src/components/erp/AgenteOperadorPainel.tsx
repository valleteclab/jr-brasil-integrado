"use client";

import { useCallback, useEffect, useState } from "react";

type Config = {
  ativo: boolean;
  entradaNotas: boolean;
  valorMaximoAuto: number | null;
  processarDesde: string | null;
  whatsappTelefone: string | null;
  ultimaExecucaoEm: string | null;
  ultimoResultado: string | null;
};

type Atividade = {
  id: string;
  tipo: "EXECUTADO" | "PENDENCIA" | "ERRO" | "DESFEITO" | string;
  status: string;
  titulo: string;
  mensagem: string;
  link: string | null;
  valor: number | null;
  motivos: string[];
  criadoEm: string;
};

type Filtro = "pendencias" | "todas";

const TIPO_PILL: Record<string, { classe: string; rotulo: string }> = {
  EXECUTADO: { classe: "pill success", rotulo: "Lançado" },
  PENDENCIA: { classe: "pill warn", rotulo: "Pendência" },
  ERRO: { classe: "pill danger", rotulo: "Erro" },
  DESFEITO: { classe: "pill mute", rotulo: "Desfeito" }
};

function dataHora(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";
}

function moeda(valor: number | null) {
  return valor == null ? "" : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Painel do agente operador: liga/desliga, limites, e o histórico do que ele fez — com
 * "Desfazer" nos lançamentos e "Resolvido/Descartar" nas pendências.
 */
export function AgenteOperadorPainel() {
  const [config, setConfig] = useState<Config | null>(null);
  const [form, setForm] = useState({ ativo: false, entradaNotas: true, teto: "", desde: "", telefone: "" });
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [pendenciasAbertas, setPendenciasAbertas] = useState(0);
  const [filtro, setFiltro] = useState<Filtro>("pendencias");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const carregar = useCallback(async () => {
    try {
      const qs = filtro === "pendencias" ? "?tipo=PENDENCIA&status=ABERTA" : "?limite=100";
      const res = await fetch(`/api/erp/agente-operador${qs}`);
      const data = (await res.json()) as { config?: Config; itens?: Atividade[]; pendenciasAbertas?: number; error?: string };
      if (!res.ok) throw new Error(data.error || "Falha ao carregar.");
      if (data.config) {
        setConfig(data.config);
        setForm({
          ativo: data.config.ativo,
          entradaNotas: data.config.entradaNotas,
          teto: data.config.valorMaximoAuto != null ? String(data.config.valorMaximoAuto) : "",
          desde: data.config.processarDesde ? data.config.processarDesde.slice(0, 10) : "",
          telefone: data.config.whatsappTelefone ?? ""
        });
      }
      setAtividades(data.itens ?? []);
      setPendenciasAbertas(data.pendenciasAbertas ?? 0);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar.");
    }
  }, [filtro]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function salvar() {
    setBusy(true);
    setErro("");
    setAviso("");
    try {
      const res = await fetch("/api/erp/agente-operador", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ativo: form.ativo,
          entradaNotas: form.entradaNotas,
          valorMaximoAuto: form.teto.trim() === "" ? null : Number(form.teto.replace(",", ".")),
          processarDesde: form.desde || null,
          whatsappTelefone: form.telefone.trim() || null
        })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Falha ao salvar.");
      setAviso("Configuração salva.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function rodarAgora() {
    setBusy(true);
    setErro("");
    setAviso("");
    try {
      const res = await fetch("/api/erp/agente-operador/executar", { method: "POST" });
      const data = (await res.json()) as { resumo?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Falha ao executar.");
      setAviso(`Ciclo concluído: ${data.resumo}.`);
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao executar.");
    } finally {
      setBusy(false);
    }
  }

  async function agir(atividade: Atividade, acao: "desfazer" | "resolver" | "descartar") {
    if (acao === "desfazer" && !window.confirm(`Desfazer "${atividade.titulo}"? A entrada será estornada (estoque e contas a pagar voltam).`)) return;
    setBusy(true);
    setErro("");
    setAviso("");
    try {
      const res = await fetch(`/api/erp/agente-operador/atividades/${atividade.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao })
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Falha na ação.");
      setAviso(acao === "desfazer" ? "Lançamento desfeito (entrada estornada)." : "Pendência encerrada.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha na ação.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {erro ? <div className="alert danger">{erro}</div> : null}
      {aviso ? <div className="alert success">{aviso}</div> : null}

      <section className="erp-card">
        <div className="erp-card-head">
          <h3>Configuração</h3>
          <span className={config?.ativo ? "pill success" : "pill mute"}>{config?.ativo ? "Ligado" : "Desligado"}</span>
        </div>
        <div className="erp-card-body">
          <label className="checkbox">
            <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
            <span>Agente ligado (roda sozinho a cada hora, depois da busca de notas na SEFAZ)</span>
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={form.entradaNotas} onChange={(e) => setForm({ ...form, entradaNotas: e.target.checked })} />
            <span>Rotina: dar entrada nas NF-e recebidas</span>
          </label>
          <div className="erp-form" style={{ padding: "12px 0" }}>
            <label>
              <span>Teto por nota para lançar sozinho (R$)</span>
              <input inputMode="decimal" placeholder="Sem teto" value={form.teto} onChange={(e) => setForm({ ...form, teto: e.target.value })} />
            </label>
            <label>
              <span>Considerar notas emitidas a partir de</span>
              <input type="date" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} />
            </label>
            <label>
              <span>WhatsApp para o resumo (com DDD)</span>
              <input inputMode="tel" placeholder="Só painel" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            </label>
          </div>
          <p className="muted">
            Lança sozinho só quando todos os itens já estão vinculados com confiança (fornecedor conhecido ou GTIN),
            a finalidade veio do cadastro ou de uma regra De/Para, as duplicatas do XML fecham com o total e a nota
            não é devolução, transferência, bonificação ou imobilizado. Notas com produto novo ou dúvida ficam como pendência.
          </p>
          <p className="muted">
            Última execução: {dataHora(config?.ultimaExecucaoEm ?? null)}
            {config?.ultimoResultado ? ` · ${config.ultimoResultado}` : ""}
          </p>
          <div className="actions">
            <button type="button" className="btn-erp primary sm" disabled={busy} onClick={() => void salvar()}>
              Salvar
            </button>
            <button type="button" className="btn-erp sm" disabled={busy || !config?.ativo} onClick={() => void rodarAgora()}>
              Rodar agora
            </button>
          </div>
        </div>
      </section>

      <section className="erp-card">
        <div className="erp-card-head">
          <h3>Atividades</h3>
          <div className="actions">
            <button type="button" className={filtro === "pendencias" ? "btn-erp primary xs" : "btn-erp xs"} onClick={() => setFiltro("pendencias")}>
              Pendências ({pendenciasAbertas})
            </button>
            <button type="button" className={filtro === "todas" ? "btn-erp primary xs" : "btn-erp xs"} onClick={() => setFiltro("todas")}>
              Tudo
            </button>
          </div>
        </div>
        <div className="erp-table-wrap solo">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Quando</th>
                <th>Situação</th>
                <th>O que aconteceu</th>
                <th>Valor</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {atividades.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    {filtro === "pendencias" ? "Nenhuma pendência aberta." : "O agente ainda não registrou atividades."}
                  </td>
                </tr>
              ) : (
                atividades.map((a) => {
                  const pill = TIPO_PILL[a.tipo] ?? { classe: "pill mute", rotulo: a.tipo };
                  const encerrada = a.tipo === "PENDENCIA" && a.status !== "ABERTA";
                  return (
                    <tr key={a.id} className={encerrada ? "row-muted" : ""}>
                      <td className="mono">{dataHora(a.criadoEm)}</td>
                      <td>
                        <span className={pill.classe}>{encerrada ? a.status.toLowerCase() : pill.rotulo}</span>
                      </td>
                      <td>
                        <strong>{a.titulo}</strong>
                        <div className="muted">
                          {a.motivos.length > 1 ? `${a.mensagem.split(":")[0]}:` : a.mensagem}
                        </div>
                        {a.motivos.length > 1 ? (
                          <ul className="muted">
                            {a.motivos.map((m) => (
                              <li key={m}>{m}</li>
                            ))}
                          </ul>
                        ) : null}
                      </td>
                      <td className="mono">{moeda(a.valor)}</td>
                      <td>
                        <div className="actions">
                          {a.link ? (
                            <a className="btn-erp xs" href={a.link}>
                              Abrir
                            </a>
                          ) : null}
                          {a.tipo === "EXECUTADO" ? (
                            <button type="button" className="btn-erp danger xs" disabled={busy} onClick={() => void agir(a, "desfazer")}>
                              Desfazer
                            </button>
                          ) : null}
                          {a.tipo === "PENDENCIA" && a.status === "ABERTA" ? (
                            <>
                              <button type="button" className="btn-erp xs" disabled={busy} onClick={() => void agir(a, "resolver")}>
                                Resolvido
                              </button>
                              <button type="button" className="btn-erp xs" disabled={busy} onClick={() => void agir(a, "descartar")}>
                                Descartar
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
