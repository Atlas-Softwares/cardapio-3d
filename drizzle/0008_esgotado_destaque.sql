ALTER TABLE "produtos" ADD COLUMN "esgotado_em" date;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "destaque" boolean DEFAULT false NOT NULL;