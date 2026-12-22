// Grava o restaurante de teste (restaurante-extra.ts) no PGlite do arquivo de teste.
import { eq } from "drizzle-orm";
import { obterBanco } from "@/server/db/cliente";
import { categorias, produtos, restaurantes } from "@/server/db/schema";
import { CATEGORIAS_EXTRA, PRODUTOS_EXTRA, RESTAURANTE_EXTRA } from "./restaurante-extra";

/** Cria o restaurante de teste publicado, com categorias e pratos; devolve o id dele. */
export async function semearRestauranteExtra(): Promise<string> {
  const banco = await obterBanco();
  return banco.transaction(async (tx) => {
    const [restaurante] = await tx.insert(restaurantes).values({
      slug: RESTAURANTE_EXTRA.slug, nome: RESTAURANTE_EXTRA.nome, descricao: RESTAURANTE_EXTRA.descricao,
      logoUrl: RESTAURANTE_EXTRA.logo, tema: RESTAURANTE_EXTRA.tema, publicado: true,
    }).returning();
    const criadas = await tx.insert(categorias).values(CATEGORIAS_EXTRA.map((categoria) => ({
      restauranteId: restaurante.id, slug: categoria.slug, nome: categoria.nome, ordem: categoria.ordem, publicado: true,
    }))).returning();
    await tx.insert(produtos).values(PRODUTOS_EXTRA.map((produto) => ({
      restauranteId: restaurante.id, categoriaId: criadas.find(({ slug }) => slug === produto.categoriaSlug)!.id,
      slug: produto.slug, nome: produto.nome, descricao: produto.descricao, precoCentavos: produto.precoCentavos,
      fotoUrl: produto.foto.url, fotoDescricao: produto.foto.descricao, fotoIlustrativa: produto.foto.ilustrativa, publicado: true,
    })));
    return restaurante.id;
  });
}

/** Apaga o restaurante de teste (categorias e pratos vão junto, em cascata). */
export async function removerRestauranteExtra() {
  await (await obterBanco()).delete(restaurantes).where(eq(restaurantes.slug, RESTAURANTE_EXTRA.slug));
}
