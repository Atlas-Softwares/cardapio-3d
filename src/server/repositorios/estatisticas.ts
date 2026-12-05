import "server-only";
import { and, eq, gte, lt, lte, sql } from "drizzle-orm";
import { diaNoBrasil, type EventoCardapio, type TipoEvento } from "../../features/estatisticas/models/evento";
import type { EstatisticasPrato, PeriodoEstatisticas } from "../../features/estatisticas/models/estatisticas";
import { exigirAdminDe } from "../auth/sessao";
import { obterBanco } from "../db/cliente";
import { categorias, estatisticasDiarias as eventos, produtos, restaurantes } from "../db/schema";

// DECISÃO: teto diário compartilhado de 2.000 por prato e tipo, sem identificar visitantes.
const LIMITE_DIARIO = 2_000;

/** Incrementa o contador somente se restaurante, categoria e produto estiverem publicados. */
export async function registrarEvento(evento: EventoCardapio, agora = new Date()) {
  const banco = await obterBanco();
  await banco.insert(eventos).select(
    banco.select({
      restauranteId: produtos.restauranteId,
      produtoId: produtos.id,
      dia: sql<string>`cast(${diaNoBrasil(agora)} as date)`.as("dia"),
      tipo: sql<TipoEvento>`cast(${evento.tipo} as tipo_evento_estatistica)`.as("tipo"),
      total: sql<number>`1`.as("total"),
    }).from(produtos)
      .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
      .innerJoin(categorias, and(eq(categorias.id, produtos.categoriaId), eq(categorias.restauranteId, produtos.restauranteId)))
      .where(and(eq(restaurantes.slug, evento.restaurante), eq(restaurantes.publicado, true),
        eq(produtos.slug, evento.produto), eq(produtos.publicado, true), eq(categorias.publicado, true))),
  ).onConflictDoUpdate({
    target: [eventos.restauranteId, eventos.dia, eventos.produtoId, eventos.tipo],
    set: { total: sql`${eventos.total} + 1` },
    setWhere: lt(eventos.total, LIMITE_DIARIO),
  });
}

/** Soma um tipo de evento por grupo com zero nos pratos sem aquela ação. */
function somarTipo(tipo: TipoEvento) {
  return sql<number>`coalesce(sum(${eventos.total}) filter (where ${eventos.tipo} = ${tipo}), 0)`.mapWith(Number);
}

/**
 * Lê a janela solicitada somente para um restaurante administrado pela sessão.
 * Todos os pratos do cadastro entram, com zero quando ninguém os viu no período.
 */
export async function listarEstatisticas(restaurante: string, periodo: PeriodoEstatisticas, agora = new Date()): Promise<EstatisticasPrato[]> {
  const { restauranteId } = await exigirAdminDe(restaurante);
  return (await obterBanco()).select({
    produtoId: produtos.id,
    nome: produtos.nome,
    visualizacoes: somarTipo("ver-produto"),
    aberturas3d: somarTipo("abrir-3d"),
    toquesAr: somarTipo("abrir-ar"),
    arIndisponivel: somarTipo("ar-indisponivel"),
    arFalhou: somarTipo("ar-falhou"),
  }).from(produtos)
    .leftJoin(eventos, and(eq(eventos.produtoId, produtos.id), eq(eventos.restauranteId, produtos.restauranteId),
      gte(eventos.dia, diaNoBrasil(agora, periodo - 1)), lte(eventos.dia, diaNoBrasil(agora))))
    .where(eq(produtos.restauranteId, restauranteId))
    .groupBy(produtos.id, produtos.nome);
}
