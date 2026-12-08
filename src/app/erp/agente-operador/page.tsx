import { PageHeader } from "@/components/shared/PageHeader";
import { AgenteOperadorPainel } from "@/components/erp/AgenteOperadorPainel";

export const dynamic = "force-dynamic";

export default function AgenteOperadorPage() {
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
