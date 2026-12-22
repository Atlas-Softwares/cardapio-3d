ALTER TABLE "categorias" ADD COLUMN "traducoes" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "traducoes" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurantes" ADD COLUMN "idiomas" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurantes" ADD CONSTRAINT "restaurantes_idiomas_validos" CHECK ("restaurantes"."idiomas" <@ array['en', 'es']::text[]);