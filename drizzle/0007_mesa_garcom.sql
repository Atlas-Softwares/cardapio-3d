CREATE TABLE "chamados_mesa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurante_id" uuid NOT NULL,
	"mesa" integer NOT NULL,
	"motivo" text NOT NULL,
	"criado" timestamp with time zone DEFAULT now() NOT NULL,
	"atendido" timestamp with time zone,
	CONSTRAINT "chamados_mesa_numero_valido" CHECK ("chamados_mesa"."mesa" between 1 and 999),
	CONSTRAINT "chamados_mesa_motivo_valido" CHECK ("chamados_mesa"."motivo" in ('garcom', 'conta'))
);
--> statement-breakpoint
ALTER TABLE "restaurantes" ADD COLUMN "quantidade_mesas" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurantes" ADD COLUMN "chamados_habilitados" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "chamados_mesa" ADD CONSTRAINT "chamados_mesa_restaurante_id_restaurantes_id_fk" FOREIGN KEY ("restaurante_id") REFERENCES "public"."restaurantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chamados_mesa_aberto_unico" ON "chamados_mesa" USING btree ("restaurante_id","mesa","motivo") WHERE "chamados_mesa"."atendido" is null;--> statement-breakpoint
CREATE INDEX "chamados_mesa_intervalo" ON "chamados_mesa" USING btree ("restaurante_id","mesa","criado");--> statement-breakpoint
CREATE INDEX "chamados_mesa_fila" ON "chamados_mesa" USING btree ("restaurante_id","criado") WHERE "chamados_mesa"."atendido" is null;--> statement-breakpoint
ALTER TABLE "restaurantes" ADD CONSTRAINT "restaurantes_quantidade_mesas_valida" CHECK ("restaurantes"."quantidade_mesas" between 1 and 999);