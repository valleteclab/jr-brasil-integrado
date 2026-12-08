import { PageHeader } from "@/components/shared/PageHeader";
import { AgenteOperadorPainel } from "@/components/erp/AgenteOperadorPainel";
import { ModuloBloqueado } from "@/components/erp/ModuloBloqueado";
import { getDevelopmentTenantScope } from "@/lib/auth/dev-session";
import { agenteOperadorLiberado } from "@/domains/agente-operador/agente-operador-use-cases";

export const dynamic = "force-dynamic";

export default async function AgenteOperadorPage() {
  // Módulo liberado por cliente pelo dono do SaaS (painel /admin).
  const scope = await getDevelopmentTenantScope();
  if (!(await agenteOperadorLiberado(scope.tenantId))) return <ModuloBloqueado titulo="Agente operador indisponível" />;

  return (
    <>
      <PageHeader eyebrow="Automação" title="Agente operador">
        <p>
          O agente faz sozinho as rotinas do dia a dia e avisa o que fez. Hoje: dar entrada nas NF-e recebidas
          da SEFAZ. Ele só lança quando tem certeza; o resto fica aqui como pendência, com o motivo.
        </p>
      </PageHeader>
      <AgenteOperadorPainel />
    </>
  );
}
