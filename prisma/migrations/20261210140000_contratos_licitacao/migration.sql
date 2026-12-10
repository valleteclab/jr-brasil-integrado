-- Contratos (licitação): controle de vigência, valor, aditivos, empenhos e notas emitidas.
-- DropIndex
DROP INDEX "NotaFiscal_obraContratoId_idx";

-- AlterTable
ALTER TABLE "ObraContrato" ADD COLUMN     "avisoDiasAntes" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "clienteId" TEXT,
ADD COLUMN     "dataAssinatura" TIMESTAMP(3),
ADD COLUMN     "gestorContrato" TEXT,
ADD COLUMN     "modalidadeLicitacao" TEXT,
ADD COLUMN     "numeroLicitacao" TEXT,
ADD COLUMN     "numeroProcesso" TEXT,
ADD COLUMN     "tipoObjeto" TEXT NOT NULL DEFAULT 'OBRA',
ADD COLUMN     "valorGlobal" DECIMAL(14,2),
ADD COLUMN     "vigenciaFim" TIMESTAMP(3),
ADD COLUMN     "vigenciaInicio" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ContratoAditivo" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "dataAssinatura" TIMESTAMP(3) NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "novaVigenciaFim" TIMESTAMP(3),
    "descricao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContratoAditivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContratoEmpenho" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "descricao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContratoEmpenho_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContratoAditivo_tenantId_empresaId_contratoId_idx" ON "ContratoAditivo"("tenantId", "empresaId", "contratoId");

-- CreateIndex
CREATE INDEX "ContratoEmpenho_tenantId_empresaId_contratoId_idx" ON "ContratoEmpenho"("tenantId", "empresaId", "contratoId");

-- CreateIndex
CREATE INDEX "ObraContrato_tenantId_empresaId_vigenciaFim_idx" ON "ObraContrato"("tenantId", "empresaId", "vigenciaFim");

-- AddForeignKey
ALTER TABLE "ObraContrato" ADD CONSTRAINT "ObraContrato_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContratoAditivo" ADD CONSTRAINT "ContratoAditivo_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ObraContrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContratoEmpenho" ADD CONSTRAINT "ContratoEmpenho_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ObraContrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;
