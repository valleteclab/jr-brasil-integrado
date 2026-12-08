-- CreateTable
CREATE TABLE "AgenteOperadorConfig" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "entradaNotas" BOOLEAN NOT NULL DEFAULT true,
    "valorMaximoAuto" DECIMAL(14,2),
    "processarDesde" TIMESTAMP(3),
    "whatsappTelefone" TEXT,
    "ultimaExecucaoEm" TIMESTAMP(3),
    "ultimoResultado" TEXT,
    "atualizadoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgenteOperadorConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgenteOperadorAtividade" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "rotina" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONCLUIDA',
    "chave" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "entidade" TEXT,
    "entidadeId" TEXT,
    "link" TEXT,
    "valor" DECIMAL(14,2),
    "detalhes" JSONB,
    "notificadoEm" TIMESTAMP(3),
    "resolvidoEm" TIMESTAMP(3),
    "resolvidoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgenteOperadorAtividade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgenteOperadorConfig_empresaId_key" ON "AgenteOperadorConfig"("empresaId");

-- CreateIndex
CREATE INDEX "AgenteOperadorConfig_tenantId_idx" ON "AgenteOperadorConfig"("tenantId");

-- CreateIndex
CREATE INDEX "AgenteOperadorAtividade_tenantId_empresaId_criadoEm_idx" ON "AgenteOperadorAtividade"("tenantId", "empresaId", "criadoEm");

-- CreateIndex
CREATE INDEX "AgenteOperadorAtividade_tenantId_empresaId_tipo_status_idx" ON "AgenteOperadorAtividade"("tenantId", "empresaId", "tipo", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AgenteOperadorAtividade_empresaId_chave_key" ON "AgenteOperadorAtividade"("empresaId", "chave");
