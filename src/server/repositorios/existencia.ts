import "server-only";
import { and, eq } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { categorias, produtos, restaurantes } from "../db/schema";

/**
 * Diz se o produto está publicado no cardápio público (restaurante, categoria e
 * produto publicados), com as mesmas regras de visibilidade de `obterProduto`.
 * Feita para o proxy: o Proxy não aplica `use cache` e `cacheTag` lança erro lá,
 * por isso esta consulta é simples, sem cache, e só lê o id (índice único
 * restaurante + slug).
 */
export async function produtoPublicadoExiste(restauranteSlug: string, produtoSlug: string): Promise<boolean> {
  const [linha] = await (await obterBanco()).select({ id: produtos.id }).from(produtos)
    .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
    .innerJoin(categorias, and(eq(categorias.id, produtos.categoriaId), eq(categorias.restauranteId, produtos.restauranteId)))
    .where(and(
      eq(restaurantes.slug, restauranteSlug), eq(restaurantes.publicado, true),
      eq(categorias.publicado, true),
      eq(produtos.slug, produtoSlug), eq(produtos.publicado, true),
    ))
    .limit(1);
  return Boolean(linha);
}
