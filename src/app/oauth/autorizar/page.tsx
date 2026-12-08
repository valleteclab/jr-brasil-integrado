import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { validarPedido } from "@/mcp/oauth";

export const dynamic = "force-dynamic";

/**
 * Consentimento OAuth do MCP: um aplicativo de IA (claude.ai, ChatGPT…) pede para operar o
 * ERP em nome do usuário. Exige login normal; a autorização vale para a empresa ativa da
 * sessão e com as permissões do usuário. A decisão é postada em /api/oauth/autorizar.
 */

type Params = Record<string, string | string[] | undefined>;

const CAMPOS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource"];

function plano(p: Params): Record<string, string | undefined> {
  return Object.fromEntries(CAMPOS.map((k) => [k, Array.isArray(p[k]) ? p[k]![0] : (p[k] as string | undefined)]));
}

const caixa: React.CSSProperties = {
  width: "100%",
  maxWidth: 440,
  background: "#fff",
  borderRadius: 12,
  padding: 32,
  boxShadow: "0 10px 40px rgba(0,0,0,.25)"
};

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--erp-bg, #0f172a)", padding: 20 }}>
      <div style={caixa}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/xerp-192.png" alt="XERP" width={56} height={56} style={{ borderRadius: 12, display: "block", margin: "0 auto 10px" }} />
          <h1 style={{ fontFamily: "Barlow Condensed, sans-serif", fontWeight: 800, fontSize: 24, margin: 0, letterSpacing: 1 }}>XERP</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

export default async function AutorizarPage({ searchParams }: { searchParams: Params }) {
  const p = plano(searchParams);
  const session = await getSession();
  if (!session) {
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as Array<[string, string]>).toString();
    redirect(`/login?voltar=${encodeURIComponent(`/oauth/autorizar?${qs}`)}`);
  }

  const r = await validarPedido(p);
  if (!r.ok && !r.fatal) redirect(r.redirect);
  if (!r.ok) {
    return (
      <Moldura>
        <div className="alert danger"><span>{r.mensagem}</span></div>
        <p style={{ fontSize: 13, color: "var(--erp-mute)", marginTop: 12 }}>
          Volte ao aplicativo e tente conectar de novo.
        </p>
      </Moldura>
    );
  }

  if (!session.scope) {
    return (
      <Moldura>
        <div className="alert danger"><span>Entre com um usuário de empresa para conectar aplicativos ao ERP.</span></div>
      </Moldura>
    );
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.scope.empresaId },
    select: { razaoSocial: true, nomeFantasia: true }
  });
  const { pedido } = r;
  const destino = new URL(pedido.redirectUri).host;

  return (
    <Moldura>
      <h2 style={{ fontSize: 18, margin: "0 0 6px", textAlign: "center" }}>
        <b>{pedido.clienteNome}</b> quer acessar o XERP
      </h2>
      <p style={{ fontSize: 13, color: "var(--erp-mute)", textAlign: "center", margin: "0 0 18px" }}>
        Retorno para <span className="mono">{destino}</span>
      </p>

      <div style={{ fontSize: 13.5, lineHeight: 1.55, background: "var(--erp-bg-soft, #f1f5f9)", borderRadius: 8, padding: "12px 14px", marginBottom: 16 }}>
        <div>
          Empresa: <b>{empresa?.nomeFantasia || empresa?.razaoSocial}</b>
        </div>
        <div>
          Usuário: <b>{session.nome}</b>
        </div>
        <p style={{ margin: "10px 0 0" }}>
          O aplicativo poderá consultar e operar o sistema desta empresa (notas fiscais, entradas, SPED,
          financeiro, cadastros e configurações) <b>com as mesmas permissões do seu usuário</b>. Emissões,
          cancelamentos e exclusões só acontecem depois que você confirmar na conversa.
        </p>
        <p style={{ margin: "8px 0 0", color: "var(--erp-mute)" }}>
          Você pode desconectar quando quiser em Configurações → IA.
        </p>
      </div>

      <form method="post" action="/api/oauth/autorizar" style={{ display: "flex", gap: 10 }}>
        {Object.entries(p).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
        <button type="submit" name="decisao" value="negar" className="btn-erp ghost" style={{ flex: 1, height: 44 }}>
          Cancelar
        </button>
        <button type="submit" name="decisao" value="autorizar" className="btn-erp primary" style={{ flex: 1, height: 44 }}>
          Autorizar
        </button>
      </form>
    </Moldura>
  );
}
