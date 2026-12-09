"use client";

import { useCallback, useEffect, useState } from "react";

type Config = {
  ativo: boolean;
  entradaNotas: boolean;
  somenteObservar: boolean;
  dataEntrada: "EMISSAO" | "LANCAMENTO";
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
  decisao: string | null;
  itens: ItemObservado[];
  criadoEm: string;
};

type ItemObservado = {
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
  precisaPreco?: boolean;
  precoSugerido?: number | null;
};

/** De onde veio a finalidade, em palavras do usuário. */
const ORIGEM_FINALIDADE: Record<string, string> = {
  PRODUTO_FISCAL: "cadastro do produto",
  DEPARA: "regra De/Para",
  MANUAL: "definida à mão",
  IA: "sugestão da IA",
  HEURISTICA: "palpite pela nota"
};

const DECISAO_PILL: Record<string, { classe: string; rotulo: string }> = {
  LANCARIA: { classe: "pill success", rotulo: "Lançaria" },
  PENDENCIA: { classe: "pill warn", rotulo: "Conferência" },
  ERRO: { classe: "pill danger", rotulo: "Erro" }
};

type Filtro = "pendencias" | "observacoes" | "todas";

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
  const [form, setForm] = useState({ ativo: false, entradaNotas: true, somenteObservar: false, dataEntrada: "EMISSAO" as Config["dataEntrada"], teto: "", desde: "", telefone: "" });
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [pendenciasAbertas, setPendenciasAbertas] = useState(0);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  /** Pendência em confirmação com itens que viram produto novo: preço de venda por item. */
  const [confirmando, setConfirmando] = useState<{ id: string; precos: Record<string, string> } | null>(null);

  const carregar = useCallback(async () => {
    try {
      const qs =
        filtro === "pendencias" ? "?tipo=PENDENCIA&status=ABERTA" : filtro === "observacoes" ? "?tipo=OBSERVADO&limite=100" : "?limite=100";
      const res = await fetch(`/api/erp/agente-operador${qs}`);
      const data = (await res.json()) as { config?: Config; itens?: Atividade[]; pendenciasAbertas?: number; error?: string };
      if (!res.ok) throw new Error(data.error || "Falha ao carregar.");
      if (data.config) {
        setConfig(data.config);
        setForm({
          ativo: data.config.ativo,
          entradaNotas: data.config.entradaNotas,
          somenteObservar: data.config.somenteObservar,
          dataEntrada: data.config.dataEntrada,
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
          somenteObservar: form.somenteObservar,
          dataEntrada: form.dataEntrada,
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

  function iniciarConfirmacao(atividade: Atividade) {
    const novos = atividade.itens.filter((i) => i.precisaPreco);
    if (!novos.length) {
      void agir(atividade, "confirmar");
      return;
    }
    setConfirmando({
      id: atividade.id,
      precos: Object.fromEntries(novos.map((i) => [String(i.item), i.precoSugerido ? i.precoSugerido.toFixed(2).replace(".", ",") : ""]))
    });
  }

  async function agir(atividade: Atividade, acao: "confirmar" | "desfazer" | "resolver" | "descartar") {
    const comPrecos = acao === "confirmar" && confirmando?.id === atividade.id;
    if (acao === "desfazer" && !window.confirm(`Desfazer "${atividade.titulo}"? A entrada será estornada (estoque e contas a pagar voltam).`)) return;
    if (
      acao === "confirmar" &&
      !comPrecos &&
      !window.confirm(
        `Lançar "${atividade.titulo.replace(/ precisa de conferência$/, "")}" como está na lista? ` +
          "Itens sem produto viram produto novo; estoque e contas a pagar são gerados. Dá para desfazer depois."
      )
    )
      return;
    setBusy(true);
    setErro("");
    setAviso("");
    try {
      const res = await fetch(`/api/erp/agente-operador/atividades/${atividade.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao,
          ...(comPrecos && confirmando
            ? { precos: Object.fromEntries(Object.entries(confirmando.precos).map(([k, v]) => [k, Number(v.replace(/\./g, "").replace(",", "."))])) }
            : {})
        })
      });
      const data = (await res.json()) as { error?: string; outrasLancadas?: number };
      if (!res.ok) throw new Error(data.error || "Falha na ação.");
      if (comPrecos) setConfirmando(null);
      setAviso(
        acao === "confirmar"
          ? data.outrasLancadas
            ? `Nota lançada. Com o que aprendi, lancei também ${data.outrasLancadas} ${data.outrasLancadas === 1 ? "outra nota" : "outras notas"} do mesmo fornecedor.`
            : "Nota lançada."
          : acao === "desfazer" ? "Lançamento desfeito (entrada estornada)." : "Pendência encerrada."
      );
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
          <span className={config?.ativo ? (config.somenteObservar ? "pill warn" : "pill success") : "pill mute"}>
            {config?.ativo ? (config.somenteObservar ? "Só observando" : "Ligado") : "Desligado"}
          </span>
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
          <label className="checkbox">
            <input type="checkbox" checked={form.somenteObservar} onChange={(e) => setForm({ ...form, somenteObservar: e.target.checked })} />
            <span>
              Só observar: analisa cada nota e mostra o que faria (vínculo, finalidade e CFOP de cada item), sem lançar
              nem gravar nada. Desmarque quando as análises estiverem certas.
            </span>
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
              <span>Data de entrada no SPED</span>
              <select value={form.dataEntrada} onChange={(e) => setForm({ ...form, dataEntrada: e.target.value as Config["dataEntrada"] })}>
                <option value="EMISSAO">Data de emissão da nota</option>
                <option value="LANCAMENTO">Dia em que o agente lançou</option>
              </select>
            </label>
            <label>
              <span>WhatsApp para o resumo (com DDD)</span>
              <input inputMode="tel" placeholder="Só painel" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
            </label>
          </div>
          <p className="muted">
            Lança sozinho só quando todos os itens já estão vinculados com confiança (fornecedor conhecido ou GTIN),
            a finalidade veio do cadastro ou de uma regra De/Para, as duplicatas do XML fecham com o total e a nota
            não é devolução, transferência, bonificação ou imobilizado. As demais ficam aqui com o que ele faria em
            cada item: confira e use “Confirmar e lançar” (ou abra a nota para ajustar).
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
            <button type="button" className={filtro === "observacoes" ? "btn-erp primary xs" : "btn-erp xs"} onClick={() => setFiltro("observacoes")}>
              Observações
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
                    {filtro === "pendencias"
                      ? "Nenhuma pendência aberta."
                      : filtro === "observacoes"
                        ? "Nenhuma nota observada ainda."
                        : "O agente ainda não registrou atividades."}
                  </td>
                </tr>
              ) : (
                atividades.map((a) => {
                  const pill =
                    a.tipo === "OBSERVADO"
                      ? DECISAO_PILL[a.decisao ?? ""] ?? { classe: "pill mute", rotulo: "Observado" }
                      : TIPO_PILL[a.tipo] ?? { classe: "pill mute", rotulo: a.tipo };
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
                        {a.itens.length ? (
                          <ItensObservados
                            itens={a.itens}
                            precos={confirmando?.id === a.id ? confirmando.precos : undefined}
                            onPreco={(item, valor) =>
                              setConfirmando((c) => (c ? { ...c, precos: { ...c.precos, [item]: valor } } : c))
                            }
                          />
                        ) : null}
                        {confirmando?.id === a.id ? (
                          <div className="actions" style={{ marginTop: 8 }}>
                            <span className="muted">Confira o preço de venda dos produtos novos (sugerido pela margem padrão).</span>
                            <button type="button" className="btn-erp primary xs" disabled={busy} onClick={() => void agir(a, "confirmar")}>
                              Lançar agora
                            </button>
                            <button type="button" className="btn-erp xs" disabled={busy} onClick={() => setConfirmando(null)}>
                              Cancelar
                            </button>
                          </div>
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
                              {a.itens.length ? (
                                <button type="button" className="btn-erp primary xs" disabled={busy} onClick={() => iniciarConfirmacao(a)}>
                                  Confirmar e lançar
                                </button>
                              ) : null}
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

/** Retrato dos itens de uma nota observada: como cada um entraria. */
function ItensObservados({
  itens,
  precos,
  onPreco
}: {
  itens: ItemObservado[];
  precos?: Record<string, string>;
  onPreco?: (item: string, valor: string) => void;
}) {
  return (
    <table className="erp-table" style={{ marginTop: 8 }}>
      <thead>
        <tr>
          <th>Item da nota</th>
          <th>Vincularia a</th>
          <th>Finalidade</th>
          <th>CFOP</th>
        </tr>
      </thead>
      <tbody>
        {itens.map((i) => (
          <tr key={i.item}>
            <td>
              {i.item}. {i.descricao} <span className="muted">· {i.quantidade.toLocaleString("pt-BR")}</span>
            </td>
            <td>
              {i.produto ? (
                <>
                  {i.produto} <span className="muted">({i.confianca ?? 0}%)</span>
                </>
              ) : (
                <span className="muted">{i.movimentaEstoque ? "produto novo" : "não entra no estoque"}</span>
              )}
              {precos && precos[String(i.item)] !== undefined ? (
                <label style={{ display: "block", marginTop: 4 }}>
                  <span className="muted">Preço de venda (R$)</span>
                  <input
                    inputMode="decimal"
                    value={precos[String(i.item)]}
                    onChange={(e) => onPreco?.(String(i.item), e.target.value)}
                    style={{ width: 110, display: "block" }}
                  />
                </label>
              ) : null}
            </td>
            <td>
              {i.finalidade ?? "—"}
              {i.finalidadeOrigem ? <div className="muted">{ORIGEM_FINALIDADE[i.finalidadeOrigem] ?? i.finalidadeOrigem}</div> : null}
            </td>
            <td className="mono">
              {i.cfopEntrada ?? "—"}
              {i.cfopFornecedor ? <div className="muted">fornecedor {i.cfopFornecedor}</div> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
