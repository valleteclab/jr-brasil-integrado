-- Agente operador: modo "só observar" (ligado por padrão, inclusive nas configurações existentes).
ALTER TABLE "AgenteOperadorConfig" ADD COLUMN "somenteObservar" BOOLEAN NOT NULL DEFAULT true;
