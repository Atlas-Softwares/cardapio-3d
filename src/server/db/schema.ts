import "server-only";
import { sql } from "drizzle-orm";
import { boolean, check, date, doublePrecision, foreignKey, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { ALERGENOS, DIETAS } from "../../features/cardapio/models/alimentacao";
import type { TemaRestaurante } from "../../features/cardapio/models/restaurante";
import { TIPOS_EVENTO } from "../../features/estatisticas/models/evento";
import type { HorarioSemana } from "../../features/horario/models/horario";
import type { IdiomaExtra, Traducoes } from "../../features/idiomas/models/idiomas";
import type { DimensoesFisicas, OrigemModelo, ValidacaoEscala } from "../../shared/types/modelo-3d";

/** Estados de conferência compatíveis com o cardápio. */
export const validacaoEscala = pgEnum("validacao_escala", ["pendente", "validada-arquivo", "validada-aparelho", "reprovada"] as const satisfies readonly ValidacaoEscala[]);

/** Origens aceitas no cadastro de modelos. */
export const origemModelo = pgEnum("origem_modelo", ["fotogrametria", "modelagem", "restaurante", "demonstrativo"] as const satisfies readonly OrigemModelo[]);

/** Papel de acesso administrativo. */
export const papelMembro = pgEnum("papel_membro", ["admin"]);

/** Papéis globais, separados dos vínculos de administração por restaurante. */
export const papelUsuario = pgEnum("papel_usuario", ["restaurante", "plataforma"]);

/** Identidade white-label e publicação do cardápio. */
export const restaurantes = pgTable("restaurantes", {
  id: uuid().defaultRandom().primaryKey(),
  slug: text().notNull().unique(),
  nome: text().notNull(),
  /** Texto da apresentação e dos metadados do restaurante. */
  descricao: text(),
  logoUrl: text("logo_url").notNull(),
  tema: jsonb().$type<TemaRestaurante>().notNull(),
  avaliacaoGoogleUrl: text("avaliacao_google_url"),
  publicado: boolean().default(false).notNull(),
  /** Quantidade de mesas com QR numerado. */
  quantidadeMesas: integer("quantidade_mesas").default(1).notNull(),
  /** Aceita solicitações de atendimento das mesas. */
  chamadosHabilitados: boolean("chamados_habilitados").default(false).notNull(),
  /** Versão dos QRs das mesas: entra no token; "Gerar novos QRs" soma 1 e invalida os cartões antigos. */
  versaoQr: integer("versao_qr").default(1).notNull(),
  /** Idiomas extras ligados no cardápio público (inglês e espanhol); o português vale sempre. */
  idiomas: text().array().$type<IdiomaExtra[]>().default(sql`'{}'`).notNull(),
  /** Horário de funcionamento (7 dias, domingo primeiro, horário de Brasília); null = não informado. */
  horarios: jsonb().$type<HorarioSemana>(),
}, (t) => [
  check("restaurantes_quantidade_mesas_valida", sql`${t.quantidadeMesas} between 1 and 999`),
  check("restaurantes_versao_qr_valida", sql`${t.versaoQr} >= 1`),
  check("restaurantes_idiomas_validos", sql`${t.idiomas} <@ array['en', 'es']::text[]`),
  check("restaurantes_horarios_semana", sql`${t.horarios} is null or (jsonb_typeof(${t.horarios}) = 'array' and jsonb_array_length(${t.horarios}) = 7)`),
]);

/** Solicitações anônimas de atendimento. */
export const chamadosMesa = pgTable("chamados_mesa", {
  id: uuid().defaultRandom().primaryKey(),
  restauranteId: uuid("restaurante_id").notNull().references(() => restaurantes.id, { onDelete: "cascade" }),
  mesa: integer().notNull(),
  motivo: text().$type<"garcom" | "conta">().notNull(),
  criado: timestamp({ withTimezone: true }).defaultNow().notNull(),
  atendido: timestamp({ withTimezone: true }),
}, (t) => [
  check("chamados_mesa_numero_valido", sql`${t.mesa} between 1 and 999`),
  check("chamados_mesa_motivo_valido", sql`${t.motivo} in ('garcom', 'conta')`),
  uniqueIndex("chamados_mesa_aberto_unico").on(t.restauranteId, t.mesa, t.motivo).where(sql`${t.atendido} is null`),
  index("chamados_mesa_intervalo").on(t.restauranteId, t.mesa, t.criado),
  index("chamados_mesa_fila").on(t.restauranteId, t.criado).where(sql`${t.atendido} is null`),
]);

/** Credenciais e identificação dos administradores. */
export const usuarios = pgTable("usuarios", {
  id: uuid().defaultRandom().primaryKey(),
  email: text().notNull().unique(),
  nome: text().notNull(),
  senhaHash: text("senha_hash").notNull(),
  /** Define a área inicial e as permissões globais do usuário. */
  papel: papelUsuario().default("restaurante").notNull(),
  /** Exige a substituição de uma senha entregue pela plataforma. */
  trocaObrigatoria: boolean("troca_obrigatoria").default(false).notNull(),
  /** Prazo para autenticar e concluir a troca da senha provisória. */
  senhaTemporariaExpiraEm: timestamp("senha_temporaria_expira_em", { withTimezone: true }),
});

/** Vínculos administrativos, com acesso a vários restaurantes por usuário. */
export const membros = pgTable("membros", {
  usuarioId: uuid("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
  restauranteId: uuid("restaurante_id").notNull().references(() => restaurantes.id, { onDelete: "cascade" }),
  papel: papelMembro().default("admin").notNull(),
}, (t) => [primaryKey({ columns: [t.usuarioId, t.restauranteId] }), index().on(t.restauranteId)]);

/** Sessões revogáveis; armazena somente o hash do token. */
export const sessoes = pgTable("sessoes", {
  tokenHash: text("token_hash").primaryKey(),
  usuarioId: uuid("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
});

/** Contadores compartilhados de tentativas de login e de convite. */
export const tentativasLogin = pgTable("tentativas_login", {
  /** Tipo do contador seguido do hash ou do identificador interno do operador. */
  chave: text().primaryKey(),
  /** Número de tentativas na janela corrente. */
  total: integer().notNull(),
  /** Fim da janela ou do bloqueio quando o contador alcança o limite. */
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
}, (t) => [index().on(t.expiraEm)]);

/** Categorias publicáveis identificadas por slug dentro do restaurante. */
export const categorias = pgTable("categorias", {
  id: uuid().defaultRandom().primaryKey(),
  restauranteId: uuid("restaurante_id").notNull().references(() => restaurantes.id, { onDelete: "cascade" }),
  slug: text().notNull(),
  nome: text().notNull(),
  ordem: integer().default(0).notNull(),
  publicado: boolean().default(false).notNull(),
  /** Nome da categoria em inglês e espanhol (opcional). */
  traducoes: jsonb().$type<Traducoes>().default(sql`'{}'::jsonb`).notNull(),
}, (t) => [unique().on(t.restauranteId, t.slug), unique().on(t.restauranteId, t.id)]);

/** Valores que o cadastro aceita para dietas. */
export const dietaProduto = pgEnum("dieta_produto", DIETAS);

/** Valores que o cadastro aceita para alergênicos. */
export const alergenoProduto = pgEnum("alergeno_produto", ALERGENOS);

/** Produtos com categoria do mesmo restaurante, preço em centavos e medidas físicas opcionais. */
export const produtos = pgTable("produtos", {
  id: uuid().defaultRandom().primaryKey(),
  restauranteId: uuid("restaurante_id").notNull().references(() => restaurantes.id, { onDelete: "cascade" }),
  categoriaId: uuid("categoria_id").notNull(),
  slug: text().notNull(),
  nome: text().notNull(),
  descricao: text().notNull(),
  dietas: dietaProduto().array().default(sql`'{}'`).notNull(),
  alergenos: alergenoProduto().array().default(sql`'{}'`).notNull(),
  /** Nome e descrição em inglês e espanhol (opcionais; sem tradução, o cardápio mostra o português). */
  traducoes: jsonb().$type<Traducoes>().default(sql`'{}'::jsonb`).notNull(),
  precoCentavos: integer("preco_centavos").notNull(),
  fotoUrl: text("foto_url").notNull(),
  fotoDescricao: text("foto_descricao").default("").notNull(),
  fotoIlustrativa: boolean("foto_ilustrativa").default(false).notNull(),
  publicado: boolean().default(false).notNull(),
  larguraCm: doublePrecision("largura_cm"),
  profundidadeCm: doublePrecision("profundidade_cm"),
  alturaCm: doublePrecision("altura_cm"),
  /**
   * Dia (horário de Brasília) em que o prato foi marcado como esgotado.
   * Guarda a data, não um booleano: no dia seguinte o prato volta sozinho.
   */
  esgotadoEm: date("esgotado_em", { mode: "string" }),
  /** Aparece na seção "Destaques" do topo do cardápio (até 3 por restaurante, conferido no servidor). */
  destaque: boolean().default(false).notNull(),
}, (t) => [
  unique().on(t.restauranteId, t.slug),
  unique().on(t.restauranteId, t.id),
  foreignKey({ columns: [t.restauranteId, t.categoriaId], foreignColumns: [categorias.restauranteId, categorias.id] }),
  check("produtos_preco_valido", sql`${t.precoCentavos} >= 0`),
]);

/** Modelo e auditoria de escala, vinculados a um único produto do restaurante. */
export const modelos3d = pgTable("modelos_3d", {
  produtoId: uuid("produto_id").primaryKey(),
  restauranteId: uuid("restaurante_id").notNull().references(() => restaurantes.id, { onDelete: "cascade" }),
  glbChave: text("glb_chave").notNull(),
  usdzChave: text("usdz_chave"),
  posterUrl: text("poster_url").notNull(),
  validacaoEscala: validacaoEscala("validacao_escala").default("pendente").notNull(),
  medidasArquivo: jsonb("medidas_arquivo").$type<DimensoesFisicas>().notNull(),
  validadoAparelhoPor: uuid("validado_aparelho_por").references(() => usuarios.id),
  validadoAparelhoEm: timestamp("validado_aparelho_em", { withTimezone: true }),
  arHabilitado: boolean("ar_habilitado").default(false).notNull(),
  origem: origemModelo().notNull(),
  credito: text(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index().on(t.restauranteId),
  foreignKey({ columns: [t.restauranteId, t.produtoId], foreignColumns: [produtos.restauranteId, produtos.id] }).onDelete("cascade"),
  check("modelos_3d_ar_utilizavel", sql`not ${t.arHabilitado} or ${t.validacaoEscala} <> 'reprovada'`),
  check("modelos_3d_validacao_fisica_auditada", sql`${t.validacaoEscala} <> 'validada-aparelho' or (${t.validadoAparelhoPor} is not null and ${t.validadoAparelhoEm} is not null)`),
]);

/** Contadores anônimos do produto permitidos no banco. */
export const tipoEventoEstatistica = pgEnum("tipo_evento_estatistica", TIPOS_EVENTO);

/** Uma linha por restaurante, dia, produto e tipo, sem identificador de visitante. */
export const estatisticasDiarias = pgTable("estatisticas_diarias", {
  /** Restaurante proprietário do produto. */
  restauranteId: uuid("restaurante_id").notNull(),
  /** Produto ao qual o contador pertence. */
  produtoId: uuid("produto_id").notNull(),
  /** Dia do calendário em UTC. */
  dia: date().notNull(),
  /** Ação registrada pela página pública. */
  tipo: tipoEventoEstatistica().notNull(),
  /** Total acumulado nesse dia. */
  total: integer().notNull(),
}, (t) => [
  primaryKey({ columns: [t.restauranteId, t.dia, t.produtoId, t.tipo] }),
  foreignKey({ columns: [t.restauranteId, t.produtoId], foreignColumns: [produtos.restauranteId, produtos.id] }).onDelete("cascade"),
  check("estatisticas_diarias_total_positivo", sql`${t.total} > 0`),
]);
