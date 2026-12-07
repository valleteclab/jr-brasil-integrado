-- Vincula a chave de API do agente/MCP ao usuário que a criou (aditiva, nullable).
ALTER TABLE "ChaveApiAgente" ADD COLUMN "usuarioId" TEXT;

ALTER TABLE "ChaveApiAgente" ADD CONSTRAINT "ChaveApiAgente_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
