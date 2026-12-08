-- Agente operador vira módulo liberado por cliente pelo dono do SaaS (opt-in, desligado por padrão).
ALTER TABLE "Tenant" ADD COLUMN "agenteOperadorHabilitado" BOOLEAN NOT NULL DEFAULT false;
