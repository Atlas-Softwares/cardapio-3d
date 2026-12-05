// Acesso aos dados do cardápio. Hoje lê os mocks de dados-demo.ts; depois vira
// chamada à API, mantendo as mesmas assinaturas (por isso já são assíncronas).
// Toda busca de categoria/produto recebe o slug do restaurante: um restaurante
// nunca enxerga os dados de outro.
import { ordenarCategorias, type Categoria } from "../models/categoria";
import type { Produto } from "../models/produto";
import { slugReservado, type Restaurante } from "../models/restaurante";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO, RESTAURANTES_DEMO } from "./dados-demo";

/** Lista todos os restaurantes publicados (página inicial e geração estática das rotas). */
export async function listarRestaurantes(): Promise<Restaurante[]> {
  return [...RESTAURANTES_DEMO];
}

/** Busca um restaurante pelo slug da URL; `null` se não existir ou se o slug for reservado (ex.: "painel"). */
export async function obterRestaurante(slug: string): Promise<Restaurante | null> {
  if (slugReservado(slug)) return null;
  return RESTAURANTES_DEMO.find((r) => r.slug === slug) ?? null;
}

/** Categorias de um restaurante, já na ordem do cardápio. */
export async function listarCategorias(restauranteSlug: string): Promise<Categoria[]> {
  return ordenarCategorias(CATEGORIAS_DEMO.filter((c) => c.restauranteSlug === restauranteSlug));
}

/** Produtos de um restaurante, na ordem do cadastro. */
export async function listarProdutos(restauranteSlug: string): Promise<Produto[]> {
  return PRODUTOS_DEMO.filter((p) => p.restauranteSlug === restauranteSlug);
}

/** Busca um produto pelo slug dentro de um restaurante; `null` se não existir nesse restaurante. */
export async function obterProduto(restauranteSlug: string, produtoSlug: string): Promise<Produto | null> {
  return PRODUTOS_DEMO.find((p) => p.restauranteSlug === restauranteSlug && p.slug === produtoSlug) ?? null;
}
