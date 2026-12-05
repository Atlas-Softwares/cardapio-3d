import "server-only";
import { and, eq, or } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { categorias, membros, modelos3d, produtos, restaurantes } from "../db/schema";
import { lerSessao } from "../auth/sessao";
import { armazenamento, interpretarChave } from "./local";

/** Resolve uma referência atual a um arquivo do restaurante. */
async function arquivoReferenciado(chave: string, publico: boolean) {
  const partes = interpretarChave(chave);
  if (!partes) return null;
  const url = armazenamento.url(chave);
  const banco = await obterBanco();
  if (partes.produtoId === partes.restauranteId) {
    if (partes.extensao === "glb" || partes.extensao === "usdz") return null;
    const [logo] = await banco.select({ id: restaurantes.id }).from(restaurantes)
      .where(and(eq(restaurantes.id, partes.restauranteId), eq(restaurantes.logoUrl, url),
        publico ? eq(restaurantes.publicado, true) : undefined));
    return logo ? partes : null;
  }
  const referencia = partes.extensao === "glb" ? eq(modelos3d.glbChave, chave)
    : partes.extensao === "usdz" ? eq(modelos3d.usdzChave, chave)
    : or(eq(produtos.fotoUrl, url), eq(modelos3d.posterUrl, url), eq(restaurantes.logoUrl, url));
  const [referenciado] = await banco.select({ id: produtos.id }).from(produtos)
    .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
    .innerJoin(categorias, and(eq(categorias.id, produtos.categoriaId), eq(categorias.restauranteId, produtos.restauranteId)))
    .leftJoin(modelos3d, and(eq(modelos3d.produtoId, produtos.id), eq(modelos3d.restauranteId, produtos.restauranteId)))
    .where(and(eq(produtos.id, partes.produtoId), eq(produtos.restauranteId, partes.restauranteId),
      publico ? and(eq(produtos.publicado, true), eq(categorias.publicado, true), eq(restaurantes.publicado, true)) : undefined,
      referencia));
  return referenciado ? partes : null;
}

/** Confirma a referência pública atual. */
export async function arquivoPublicado(chave: string) {
  return arquivoReferenciado(chave, true);
}

/** Permite que o administrador veja um arquivo ainda não publicado do próprio restaurante. */
export async function arquivoAdministrado(chave: string) {
  const partes = interpretarChave(chave);
  if (!partes) return null;
  const sessao = await lerSessao();
  if (!sessao) return null;
  const [vinculo] = await (await obterBanco()).select({ id: membros.restauranteId }).from(membros)
    .where(and(eq(membros.restauranteId, partes.restauranteId), eq(membros.usuarioId, sessao.usuarioId), eq(membros.papel, "admin")));
  return vinculo ? arquivoReferenciado(chave, false) : null;
}
