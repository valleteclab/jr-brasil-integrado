import { PageHeader } from "@/components/shared/PageHeader";
import { ContratosWorkspace } from "@/components/erp/ContratosWorkspace";
import { listarContratos } from "@/domains/contratos/contratos-use-cases";
import { lerConfigContratos } from "@/domains/contratos/contratos-avisos";
import { prisma } from "@/lib/db/prisma";
import { getDevelopmentTenantScope, scopedByTenantCompany } from "@/lib/auth/dev-session";
import { ModuloBloqueado } from "@/components/erp/ModuloBloqueado";
import { moduloLiberadoNoScope } from "@/lib/auth/tenant-features";

export const dynamic = "force-dynamic";

/** Contratos (licitações): vigência, aditivos, empenhos e notas emitidas contra cada contrato. */
export default async function ContratosPage() {
  if (!(await moduloLiberadoNoScope("contratosHabilitado"))) return <ModuloBloqueado titulo="Contratos indisponível" />;

  const scope = await getDevelopmentTenantScope();
  const [contratos, config, clientes] = await Promise.all([
    listarContratos(scope),
    lerConfigContratos(scope),
    prisma.cliente.findMany({
      where: scopedByTenantCompany(scope),
      orderBy: { razaoSocial: "asc" },
      select: { id: true, razaoSocial: true, documento: true },
      take: 2000
    })
  ]);

  return (
    <>
      <PageHeader eyebrow="Financeiro & Fiscal · Contratos" title="Contratos e licitações">
        <p>
          Cadastre os contratos ganhos em licitação (ou firmados com clientes): vigência, valor, aditivos e
          empenhos. Vincule as notas emitidas e acompanhe quanto já foi faturado, quanto falta faturar, o saldo
          do empenho, o que já foi recebido e quais contratos estão para vencer.
        </p>
      </PageHeader>
      <ContratosWorkspace contratos={contratos} clientes={clientes.map((c) => ({ id: c.id, nome: c.razaoSocial, documento: c.documento }))} whatsappAviso={config.whatsappTelefone} />
    </>
  );
}
