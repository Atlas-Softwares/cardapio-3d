import "server-only";
import * as repositorio from "@/server/repositorios/cardapio";
import type { Categoria } from "../models/categoria";
import type { Produto } from "../models/produto";
import { slugReservado, type Restaurante } from "../models/restaurante";

/** Lista todos os restaurantes publicados (página inicial e geração estática das rotas). */
export async function listarRestaurantes(): Promise<Restaurante[]> {
  return (await repositorio.listarRestaurantes()).filter(({ slug }) => !slugReservado(slug));
}

/** Busca um restaurante pelo slug da URL; `null` se não existir ou se o slug for reservado (ex.: "painel"). */
export async function obterRestaurante(slug: string): Promise<Restaurante | null> {
  if (slugReservado(slug)) return null;
  return repositorio.obterRestaurante(slug);
}

/** Categorias de um restaurante, já na ordem do cardápio. */
export async function listarCategorias(restauranteSlug: string): Promise<Categoria[]> {
  return slugReservado(restauranteSlug) ? [] : repositorio.listarCategorias(restauranteSlug);
}

/** Produtos publicados de um restaurante, ordenados por categoria. */
export async function listarProdutos(restauranteSlug: string): Promise<Produto[]> {
  return slugReservado(restauranteSlug) ? [] : repositorio.listarProdutos(restauranteSlug);
}

/** Busca um produto pelo slug dentro de um restaurante; `null` se não existir nesse restaurante. */
export async function obterProduto(restauranteSlug: string, produtoSlug: string): Promise<Produto | null> {
  return slugReservado(restauranteSlug) ? null : repositorio.obterProduto(restauranteSlug, produtoSlug);
}
