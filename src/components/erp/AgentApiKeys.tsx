"use client";

import { useEffect, useState } from "react";

type Chave = {
  id: string;
  nome: string;
  role: "GESTOR" | "VENDEDOR" | "CLIENTE";
  chaveFinal: string;
  ativo: boolean;
  ultimoUsoEm: string | null;
  criadoEm: string;
  usuario: { nome: string } | null;
};

/** Aplicativo conectado por login OAuth (claude.ai, ChatGPT…). */
type Conexao = {
  id: string;
  criadoEm: string;
  ultimoUsoEm: string | null;
  cliente: { nome: string };
  usuario: { nome: string };
};

/**
 * Gerencia as chaves de API do agente/MCP da empresa. A chave em claro só aparece
 * no momento da criação (não é recuperável depois) — o usuário copia e guarda.
 */
export function AgentApiKeys() {
  const [chaves, setChaves] = useState<Chave[]>([]);
  const [nome, setNome] = useState("");
  const [role, setRole] = useState<"GESTOR" | "VENDEDOR">("GESTOR");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [novaChave, setNovaChave] = useState<string | null>(null);
  const [conexoes, setConexoes] = useState<Conexao[]>([]);
  const [origem, setOrigem] = useState("");

  async function carregar() {
    try {
      const res = await fetch("/api/erp/configuracoes/agente/chaves");
      const data = (await res.json()) as { chaves?: Chave[]; error?: string };
      if (res.ok && data.chaves) setChaves(data.chaves);
    } catch {
      /* silencioso */
    }
  }
  async function carregarConexoes() {
    try {
      const res = await fetch("/api/erp/configuracoes/agente/oauth");
      const data = (await res.json()) as { conexoes?: Conexao[] };
      if (res.ok && data.conexoes) setConexoes(data.conexoes);
    } catch {
      /* silencioso */
    }
  }
  useEffect(() => {
    setOrigem(window.location.origin);
    void carregar();
    void carregarConexoes();
  }, []);

  async function desconectar(id: string) {
    if (!window.confirm("Desconectar este aplicativo? Ele perde o acesso ao ERP na hora.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/erp/configuracoes/agente/oauth/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Não foi possível desconectar.");
      }
      await carregarConexoes();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível desconectar.");
    } finally {
      setBusy(false);
    }
  }

  async function criar() {
    setError("");
    setNovaChave(null);
    setBusy(true);
    try {
      const res = await fetch("/api/erp/configuracoes/agente/chaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nome.trim() || "Chave do agente", role })
      });
      const data = (await res.json()) as { chave?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Não foi possível criar a chave.");
      setNovaChave(data.chave ?? null);
      setNome("");
      await carregar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar a chave.");
    } finally {
      setBusy(false);
    }
  }

  async function revogar(id: string) {
    if (!window.confirm("Revogar esta chave? Integrações que a usam deixarão de funcionar.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/erp/configuracoes/agente/chaves/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Não foi possível revogar.");
      }
      await carregar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível revogar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="erp-card" style={{ marginTop: 16 }}>
      <div className="erp-card-head"><h3>Chaves de API do Agente (MCP)</h3></div>
      <div className="erp-card-body">
        <p style={{ fontSize: 12.5, color: "var(--erp-mute)", margin: "0 0 12px" }}>
          Crie uma chave para conectar agentes externos (Claude, outros clientes MCP) ao ERP desta
          empresa. Uma chave de <b>gestor</b> opera <b>todo o sistema</b> (emissão, entradas, SPED,
          financeiro, cadastros…) com as <b>mesmas permissões do seu usuário</b>; cada ação de escrita
          pede confirmação e fica na auditoria. Uma chave de <b>vendedor</b> só consulta e monta
          rascunhos de orçamento/pré-venda. A chave em claro aparece <b>apenas uma vez</b> — copie e
          guarde. Chaves antigas, sem usuário, não operam o sistema completo: gere uma nova.
        </p>
        {error && <div className="alert danger" style={{ marginBottom: 10 }}><span>{error}</span></div>}
        {novaChave && (
          <div className="alert success" style={{ marginBottom: 10 }}>
            <strong>Chave criada — copie agora (não será exibida de novo):</strong>
            <span className="mono" style={{ wordBreak: "break-all" }}>{novaChave}</span>
          </div>
        )}
        <div className="erp-form" style={{ gridTemplateColumns: "2fr 1fr auto", alignItems: "end" }}>
          <label>Nome da chave
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Claude Desktop do gestor" />
          </label>
          <label>Papel
            <select value={role} onChange={(e) => setRole(e.target.value as "GESTOR" | "VENDEDOR")}>
              <option value="GESTOR">Gestor (sistema completo)</option>
              <option value="VENDEDOR">Vendedor (rascunhos)</option>
            </select>
          </label>
          <button type="button" className="btn-erp primary sm" disabled={busy} onClick={criar}>
            {busy ? "Gerando…" : "Gerar chave"}
          </button>
        </div>

        {chaves.length > 0 && (
          <div className="erp-table-wrap solo" style={{ marginTop: 12, border: 0, borderRadius: 0 }}>
            <table className="erp-table">
              <thead><tr><th>Nome</th><th>Papel</th><th>Usuário</th><th>Final</th><th>Status</th><th>Último uso</th><th className="actions" /></tr></thead>
              <tbody>
                {chaves.map((c) => (
                  <tr key={c.id} className={c.ativo ? "" : "row-muted"}>
                    <td>{c.nome}</td>
                    <td>{c.role}</td>
                    <td>{c.usuario?.nome ?? "— (só ferramentas básicas)"}</td>
                    <td className="mono">…{c.chaveFinal}</td>
                    <td><span className={`pill ${c.ativo ? "success" : "mute"}`}><span className="dot" />{c.ativo ? "Ativa" : "Revogada"}</span></td>
                    <td>{c.ultimoUsoEm ? new Date(c.ultimoUsoEm).toLocaleString("pt-BR") : "—"}</td>
                    <td className="actions">
                      {c.ativo && <button type="button" className="btn-erp danger xs" disabled={busy} onClick={() => revogar(c.id)}>Revogar</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h4 style={{ margin: "20px 0 6px", fontSize: 14 }}>Aplicativos conectados</h4>
        <p style={{ fontSize: 12.5, color: "var(--erp-mute)", margin: "0 0 8px" }}>
          No claude.ai ou no ChatGPT, adicione um conector personalizado com o endereço
          <span className="mono"> {origem}/api/mcp/http</span> e
          entre com seu usuário quando pedido. O aplicativo opera com as suas permissões.
        </p>
        {conexoes.length === 0 ? (
          <p style={{ fontSize: 12.5, color: "var(--erp-mute)", margin: 0 }}>Nenhum aplicativo conectado.</p>
        ) : (
          <div className="erp-table-wrap solo" style={{ border: 0, borderRadius: 0 }}>
            <table className="erp-table">
              <thead><tr><th>Aplicativo</th><th>Autorizado por</th><th>Desde</th><th>Último uso</th><th className="actions" /></tr></thead>
              <tbody>
                {conexoes.map((c) => (
                  <tr key={c.id}>
                    <td>{c.cliente.nome}</td>
                    <td>{c.usuario.nome}</td>
                    <td>{new Date(c.criadoEm).toLocaleDateString("pt-BR")}</td>
                    <td>{c.ultimoUsoEm ? new Date(c.ultimoUsoEm).toLocaleString("pt-BR") : "—"}</td>
                    <td className="actions">
                      <button type="button" className="btn-erp danger xs" disabled={busy} onClick={() => desconectar(c.id)}>Desconectar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p style={{ fontSize: 11.5, color: "var(--erp-mute)", margin: "12px 0 0" }}>
          Endpoint MCP (HTTP): <span className="mono">POST /api/mcp/http</span> com header
          <span className="mono"> Authorization: Bearer &lt;chave&gt;</span>. Passo a passo em
          <span className="mono"> docs/MCP.md</span>.
        </p>
      </div>
    </div>
  );
}
