import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

/** Retorno pós-login permitido: só a tela de consentimento OAuth (caminho interno). */
function voltarSeguro(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/oauth/autorizar") && !s.startsWith("//") ? s : undefined;
}

export default async function LoginPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const voltar = voltarSeguro(searchParams.voltar);
  const session = await getSession();
  if (session && voltar) redirect(voltar);
  // Dono da plataforma (sem cliente) vai ao painel; demais ao ERP.
  if (session) redirect(session.scope ? "/erp" : "/admin");
  return <LoginForm voltarPara={voltar} />;
}
