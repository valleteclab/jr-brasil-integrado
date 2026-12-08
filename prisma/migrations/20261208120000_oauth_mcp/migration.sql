-- OAuth 2.1 do MCP (clientes por registro dinâmico, códigos PKCE e tokens). Aditiva.

-- CreateTable
CREATE TABLE "OAuthCliente" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "secretHash" TEXT,
    "nome" TEXT NOT NULL,
    "redirectUris" TEXT[],
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "OAuthCliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OAuthCodigo" (
    "id" TEXT NOT NULL,
    "codigoHash" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "codeChallenge" TEXT NOT NULL,
    "recurso" TEXT,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "OAuthCodigo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OAuthToken" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "accessHash" TEXT NOT NULL,
    "accessExpiraEm" TIMESTAMP(3) NOT NULL,
    "refreshHash" TEXT NOT NULL,
    "refreshExpiraEm" TIMESTAMP(3) NOT NULL,
    "revogadoEm" TIMESTAMP(3),
    "ultimoUsoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

CONSTRAINT "OAuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OAuthCliente_clientId_key" ON "OAuthCliente"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthCodigo_codigoHash_key" ON "OAuthCodigo"("codigoHash");

-- CreateIndex
CREATE INDEX "OAuthCodigo_tenantId_empresaId_idx" ON "OAuthCodigo"("tenantId", "empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthToken_accessHash_key" ON "OAuthToken"("accessHash");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthToken_refreshHash_key" ON "OAuthToken"("refreshHash");

-- CreateIndex
CREATE INDEX "OAuthToken_tenantId_empresaId_idx" ON "OAuthToken"("tenantId", "empresaId");

-- CreateIndex
CREATE INDEX "OAuthToken_usuarioId_idx" ON "OAuthToken"("usuarioId");

-- AddForeignKey
ALTER TABLE "OAuthCodigo" ADD CONSTRAINT "OAuthCodigo_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "OAuthCliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthToken" ADD CONSTRAINT "OAuthToken_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "OAuthCliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthToken" ADD CONSTRAINT "OAuthToken_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthToken" ADD CONSTRAINT "OAuthToken_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthToken" ADD CONSTRAINT "OAuthToken_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
