CREATE TYPE "public"."alergeno_produto" AS ENUM('gluten', 'leite', 'ovo', 'amendoim', 'castanhas', 'soja', 'peixe', 'crustaceos');--> statement-breakpoint
CREATE TYPE "public"."dieta_produto" AS ENUM('vegano', 'vegetariano', 'sem-gluten', 'sem-lactose');--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "dietas" "dieta_produto"[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "alergenos" "alergeno_produto"[] DEFAULT '{}' NOT NULL;