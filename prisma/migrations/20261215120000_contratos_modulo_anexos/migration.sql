-- Contratos: módulo liberado por cliente (opt-in), anexos (PDF) e controle do aviso de vencimento.
-- AlterTable
ALTER TABLE "ObraContrato" ADD COLUMN     "avisoVencimentoEm" TIMESTAMP(3),
ADD COLUMN     "avisoVencimentoMarco" INTEGER;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "contratosHabilitado" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ContratoAnexo" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "tipoDocumento" TEXT NOT NULL DEFAULT 'CONTRATO',
    "nome" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "conteudo" BYTEA NOT NULL,
    "enviadoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContratoAnexo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContratoAnexo_tenantId_empresaId_contratoId_idx" ON "ContratoAnexo"("tenantId", "empresaId", "contratoId");

-- AddForeignKey
ALTER TABLE "ContratoAnexo" ADD CONSTRAINT "ContratoAnexo_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ObraContrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ContratosConfig" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "whatsappTelefone" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContratosConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContratosConfig_empresaId_key" ON "ContratosConfig"("empresaId");

-- CreateIndex
CREATE INDEX "ContratosConfig_tenantId_idx" ON "ContratosConfig"("tenantId");
