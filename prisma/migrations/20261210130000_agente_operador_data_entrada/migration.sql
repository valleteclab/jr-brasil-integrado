-- Agente operador: data de entrada das notas importadas (EMISSAO | LANCAMENTO).
ALTER TABLE "AgenteOperadorConfig" ADD COLUMN "dataEntrada" TEXT NOT NULL DEFAULT 'EMISSAO';
