import { PageHeader } from "@/components/shared/PageHeader";
import { KpiCard } from "@/components/shared/KpiCard";
import { Button } from "@/components/shared/Button";
import { formatBrl } from "@/lib/formatters/currency";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { fechamentoContabilReport, type FechamentoContabilReport } from "@/lib/services/fechamento-contabil";
import { competenciaRelativa } from "@/lib/periodo";
import { ImprimirFechamento } from "@/components/erp/ImprimirFechamento";

export const dynamic = "force-dynamic";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// Fechamento do mês para a contabilidade: notas emitidas, notas pagas e despesas de cada conta e
// cartão — o que a empresa montava à mão em planilha. Padrão: mês anterior, que é o mês fechado.
export default async function FechamentoContabilPage({ searchParams }: { searchParams?: { ano?: string; mes?: string } }) {
  const anterior = competenciaRelativa(-1);
  const ano = Number(searchParams?.ano) || anterior.ano;
  const mes = Math.min(12, Math.max(1, Number(searchParams?.mes) || anterior.mes));

  let r: FechamentoContabilReport | null = null;
  let erro = "";
  try {
    r = await fechamentoContabilReport(await getDevelopmentTenantScope(), { ano, mes });
  } catch (e) {
    erro = e instanceof Error ? e.message : "Não foi possível montar o fechamento.";
  }

  const anoAtual = new Date().getFullYear();
  const csv = `/api/erp/relatorios/fechamento-contabil?ano=${ano}&mes=${mes}`;

  return (
    <>
      <PageHeader
        eyebrow="Relatórios"
        title="Fechamento para a contabilidade"
        action={
          <>
            <Button href="/erp/relatorios" variant="light">← Relatórios</Button>
            {/* Link comum, não <Button>: é um download de arquivo, não uma página. */}
            <a href={csv} className="btn-erp light" download>⬇ Excel (CSV)</a>
            <ImprimirFechamento />
          </>
        }
      >
        <p>
          Notas emitidas, notas pagas pelos clientes e despesas de cada conta e cartão no mês — pela data
          de pagamento, que é como a contabilidade confere com o extrato e a fatura.
        </p>
      </PageHeader>

      <form method="get" className="erp-card nao-imprimir" style={{ padding: 14, marginBottom: 12, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label className="field" style={{ minWidth: 150 }}>
          <span>Mês</span>
          <select name="mes" defaultValue={mes}>
            {MESES.map((nome, i) => (
              <option key={nome} value={i + 1}>{nome}</option>
            ))}
          </select>
        </label>
        <label className="field" style={{ minWidth: 110 }}>
          <span>Ano</span>
          <select name="ano" defaultValue={ano}>
            {[anoAtual, anoAtual - 1, anoAtual - 2].map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-erp primary">Ver mês</button>
      </form>

      {erro && (
        <div className="alert danger"><span className="lead">Erro:</span><span>{erro}</span></div>
      )}

      {r && (
        <>
          <h2 className="so-imprimir" style={{ margin: "0 0 8px" }}>Fechamento para a contabilidade — {r.competencia}</h2>

          <div className="kpi-row">
            <KpiCard label="Notas emitidas" value={formatBrl(r.totalNotasEmitidas)} tone="info" />
            <KpiCard label="Notas pagas (recebido)" value={formatBrl(r.totalRecebimentos)} tone="success" />
            <KpiCard label="Despesas pagas" value={formatBrl(r.totalDespesas)} tone="warn" />
          </div>

          {r.avisos.map((a) => (
            <div key={a} className="alert warning" style={{ marginBottom: 8 }}>
              <span className="lead">Atenção:</span>
              <span>{a}</span>
            </div>
          ))}

          <section className="erp-card" style={{ padding: 14, marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>Notas emitidas em {r.competencia}</h3>
            {r.notasEmitidas.length === 0 ? (
              <p className="field-hint">Nenhuma nota autorizada no mês.</p>
            ) : (
              <table className="erp-table">
                <thead><tr><th>Data</th><th>Nota</th><th>Cliente</th><th style={{ textAlign: "right" }}>Valor</th></tr></thead>
                <tbody>
                  {r.notasEmitidas.map((n) => (
                    <tr key={`${n.modelo}-${n.numero}`}>
                      <td>{n.data}</td>
                      <td>{n.modelo} {n.numero}</td>
                      <td>{n.cliente}</td>
                      <td style={{ textAlign: "right" }}>{formatBrl(n.valor)}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={3}><strong>Total</strong></td><td style={{ textAlign: "right" }}><strong>{formatBrl(r.totalNotasEmitidas)}</strong></td></tr>
                </tbody>
              </table>
            )}
            {r.notasNaoValidas.length > 0 && (
              <p className="field-hint" style={{ margin: "8px 0 0" }}>
                Fora do total: {r.notasNaoValidas.map((n) => `${n.modelo} ${n.numero} (${n.status.toLowerCase()})`).join(", ")}.
              </p>
            )}
          </section>

          <section className="erp-card" style={{ padding: 14, marginBottom: 12 }}>
            <h3 style={{ marginTop: 0 }}>Notas pagas em {r.competencia}</h3>
            {r.recebimentos.length === 0 ? (
              <p className="field-hint">Nenhum recebimento registrado no mês.</p>
            ) : (
              <table className="erp-table">
                <thead><tr><th>Data</th><th>Cliente</th><th>Nota</th><th>Conta</th><th style={{ textAlign: "right" }}>Valor</th></tr></thead>
                <tbody>
                  {r.recebimentos.map((x, i) => (
                    <tr key={i}>
                      <td>{x.data}</td>
                      <td>{x.cliente}<span className="sublabel">{x.descricao}</span></td>
                      <td>{x.nota}</td>
                      <td>{x.conta}</td>
                      <td style={{ textAlign: "right" }}>{formatBrl(x.valor)}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={4}><strong>Total</strong></td><td style={{ textAlign: "right" }}><strong>{formatBrl(r.totalRecebimentos)}</strong></td></tr>
                </tbody>
              </table>
            )}
          </section>

          {r.despesas.map((g) => (
            <section key={g.conta} className="erp-card quebra-pagina" style={{ padding: 14, marginBottom: 12 }}>
              <h3 style={{ marginTop: 0 }}>
                Despesas — {g.conta} <span className="sublabel" style={{ display: "inline" }}>{g.tipo}</span>
              </h3>
              <table className="erp-table">
                <thead>
                  <tr><th>Data</th><th>Favorecido</th><th>Nota</th><th>Classificação</th><th style={{ textAlign: "right" }}>Valor</th></tr>
                </thead>
                <tbody>
                  {g.linhas.map((d, i) => (
                    <tr key={i}>
                      <td>{d.data}</td>
                      <td>{d.favorecido || d.descricao}{d.favorecido && <span className="sublabel">{d.descricao}</span>}</td>
                      <td>{d.nota}</td>
                      <td>{d.classificacao}</td>
                      <td style={{ textAlign: "right" }}>{formatBrl(d.valor)}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={4}><strong>Total {g.conta}</strong></td><td style={{ textAlign: "right" }}><strong>{formatBrl(g.total)}</strong></td></tr>
                </tbody>
              </table>
            </section>
          ))}
          {r.despesas.length === 0 && <p className="field-hint">Nenhuma despesa paga no mês.</p>}
        </>
      )}
    </>
  );
}
