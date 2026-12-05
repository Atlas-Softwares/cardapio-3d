import "server-only";
import { and, eq, or } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { categorias, modelos3d, produtos, restaurantes } from "../db/schema";
import { armazenamento, interpretarChave } from "./local";

/** Confirma que a chave atual é referenciada por um produto público do restaurante. */
export async function arquivoPublicado(chave: string) {
  const partes = interpretarChave(chave);
  if (!partes) return null;
  const url = armazenamento.url(chave);
  const referencia = partes.extensao === "glb" ? eq(modelos3d.glbChave, chave)
    : partes.extensao === "usdz" ? eq(modelos3d.usdzChave, chave)
    : or(eq(produtos.fotoUrl, url), eq(modelos3d.posterUrl, url), eq(restaurantes.logoUrl, url));
  const [publicado] = await (await obterBanco()).select({ id: produtos.id }).from(produtos)
    .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
    .innerJoin(categorias, and(eq(categorias.id, produtos.categoriaId), eq(categorias.restauranteId, produtos.restauranteId)))
    .leftJoin(modelos3d, and(eq(modelos3d.produtoId, produtos.id), eq(modelos3d.restauranteId, produtos.restauranteId)))
    .where(and(eq(produtos.id, partes.produtoId), eq(produtos.restauranteId, partes.restauranteId),
      eq(produtos.publicado, true), eq(categorias.publicado, true), eq(restaurantes.publicado, true), referencia));
  return publicado ? partes : null;
}
