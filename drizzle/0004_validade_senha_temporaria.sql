ALTER TABLE "usuarios" ADD COLUMN "senha_temporaria_expira_em" timestamp with time zone;--> statement-breakpoint
-- DECISÃO: contas provisórias anteriores recebem 72 horas a partir da migração.
UPDATE "usuarios" SET "senha_temporaria_expira_em" = CURRENT_TIMESTAMP + INTERVAL '72 hours'
WHERE "troca_obrigatoria" = true;
