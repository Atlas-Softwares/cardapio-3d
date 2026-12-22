CREATE TYPE "public"."papel_usuario" AS ENUM('restaurante', 'plataforma');--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "papel" "papel_usuario" DEFAULT 'restaurante' NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "troca_obrigatoria" boolean DEFAULT false NOT NULL;