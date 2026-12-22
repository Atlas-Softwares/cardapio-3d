CREATE TYPE "public"."tipo_evento_estatistica" AS ENUM('ver-produto', 'abrir-3d', 'abrir-ar', 'ar-indisponivel', 'ar-falhou');--> statement-breakpoint
CREATE TABLE "estatisticas_diarias" (
	"restaurante_id" uuid NOT NULL,
	"produto_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"tipo" "tipo_evento_estatistica" NOT NULL,
	"total" integer NOT NULL,
	CONSTRAINT "estatisticas_diarias_restaurante_id_dia_produto_id_tipo_pk" PRIMARY KEY("restaurante_id","dia","produto_id","tipo"),
	CONSTRAINT "estatisticas_diarias_total_positivo" CHECK ("estatisticas_diarias"."total" > 0)
);
--> statement-breakpoint
ALTER TABLE "estatisticas_diarias" ADD CONSTRAINT "estatisticas_diarias_restaurante_id_produto_id_produtos_restaurante_id_id_fk" FOREIGN KEY ("restaurante_id","produto_id") REFERENCES "public"."produtos"("restaurante_id","id") ON DELETE cascade ON UPDATE no action;