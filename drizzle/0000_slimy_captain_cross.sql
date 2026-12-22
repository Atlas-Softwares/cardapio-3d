CREATE TYPE "public"."origem_modelo" AS ENUM('fotogrametria', 'modelagem', 'restaurante', 'demonstrativo');--> statement-breakpoint
CREATE TYPE "public"."papel_membro" AS ENUM('admin');--> statement-breakpoint
CREATE TYPE "public"."validacao_escala" AS ENUM('pendente', 'validada-arquivo', 'validada-aparelho', 'reprovada');--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurante_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"publicado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "categorias_restaurante_id_slug_unique" UNIQUE("restaurante_id","slug"),
	CONSTRAINT "categorias_restaurante_id_id_unique" UNIQUE("restaurante_id","id")
);
--> statement-breakpoint
CREATE TABLE "membros" (
	"usuario_id" uuid NOT NULL,
	"restaurante_id" uuid NOT NULL,
	"papel" "papel_membro" DEFAULT 'admin' NOT NULL,
	CONSTRAINT "membros_usuario_id_restaurante_id_pk" PRIMARY KEY("usuario_id","restaurante_id")
);
--> statement-breakpoint
CREATE TABLE "modelos_3d" (
	"produto_id" uuid PRIMARY KEY NOT NULL,
	"restaurante_id" uuid NOT NULL,
	"glb_chave" text NOT NULL,
	"usdz_chave" text,
	"poster_url" text NOT NULL,
	"validacao_escala" "validacao_escala" DEFAULT 'pendente' NOT NULL,
	"medidas_arquivo" jsonb NOT NULL,
	"validado_aparelho_por" uuid,
	"validado_aparelho_em" timestamp with time zone,
	"ar_habilitado" boolean DEFAULT false NOT NULL,
	"origem" "origem_modelo" NOT NULL,
	"credito" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "modelos_3d_ar_utilizavel" CHECK (not "modelos_3d"."ar_habilitado" or "modelos_3d"."validacao_escala" <> 'reprovada'),
	CONSTRAINT "modelos_3d_validacao_fisica_auditada" CHECK ("modelos_3d"."validacao_escala" <> 'validada-aparelho' or ("modelos_3d"."validado_aparelho_por" is not null and "modelos_3d"."validado_aparelho_em" is not null))
);
--> statement-breakpoint
CREATE TABLE "produtos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurante_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"descricao" text NOT NULL,
	"preco_centavos" integer NOT NULL,
	"foto_url" text NOT NULL,
	"foto_descricao" text DEFAULT '' NOT NULL,
	"foto_ilustrativa" boolean DEFAULT false NOT NULL,
	"publicado" boolean DEFAULT false NOT NULL,
	"largura_cm" double precision,
	"profundidade_cm" double precision,
	"altura_cm" double precision,
	CONSTRAINT "produtos_restaurante_id_slug_unique" UNIQUE("restaurante_id","slug"),
	CONSTRAINT "produtos_restaurante_id_id_unique" UNIQUE("restaurante_id","id"),
	CONSTRAINT "produtos_preco_valido" CHECK ("produtos"."preco_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "restaurantes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"logo_url" text NOT NULL,
	"tema" jsonb NOT NULL,
	"avaliacao_google_url" text,
	"publicado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "restaurantes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"nome" text NOT NULL,
	"senha_hash" text NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_restaurante_id_restaurantes_id_fk" FOREIGN KEY ("restaurante_id") REFERENCES "public"."restaurantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros" ADD CONSTRAINT "membros_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros" ADD CONSTRAINT "membros_restaurante_id_restaurantes_id_fk" FOREIGN KEY ("restaurante_id") REFERENCES "public"."restaurantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_3d" ADD CONSTRAINT "modelos_3d_restaurante_id_restaurantes_id_fk" FOREIGN KEY ("restaurante_id") REFERENCES "public"."restaurantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_3d" ADD CONSTRAINT "modelos_3d_validado_aparelho_por_usuarios_id_fk" FOREIGN KEY ("validado_aparelho_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_3d" ADD CONSTRAINT "modelos_3d_restaurante_id_produto_id_produtos_restaurante_id_id_fk" FOREIGN KEY ("restaurante_id","produto_id") REFERENCES "public"."produtos"("restaurante_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_restaurante_id_restaurantes_id_fk" FOREIGN KEY ("restaurante_id") REFERENCES "public"."restaurantes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_restaurante_id_categoria_id_categorias_restaurante_id_id_fk" FOREIGN KEY ("restaurante_id","categoria_id") REFERENCES "public"."categorias"("restaurante_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "membros_restaurante_id_index" ON "membros" USING btree ("restaurante_id");--> statement-breakpoint
CREATE INDEX "modelos_3d_restaurante_id_index" ON "modelos_3d" USING btree ("restaurante_id");