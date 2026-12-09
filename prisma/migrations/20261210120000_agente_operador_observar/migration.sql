-- Agente operador: modo opcional "só observar" (desligado por padrão).
ALTER TABLE "AgenteOperadorConfig" ADD COLUMN "somenteObservar" BOOLEAN NOT NULL DEFAULT false;
