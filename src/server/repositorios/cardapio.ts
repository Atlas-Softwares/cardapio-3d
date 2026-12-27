import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheTag } from "next/cache";
import type { Categoria } from "../../features/cardapio/models/categoria";
import { hojeNoBrasil } from "../../features/cardapio/models/disponibilidade";
import type { Produto } from "../../features/cardapio/models/produto";
import type { Restaurante } from "../../features/cardapio/models/restaurante";
import { urlModelo } from "../armazenamento/url-modelo";
import { obterBanco } from "../db/cliente";
import { categorias, modelos3d, produtos, restaurantes } from "../db/schema";

/** Converte a identidade persistida no contrato público. */
function paraRestaurante(r: typeof restaurantes.$inferSelect): Restaurante {
  return {
    slug: r.slug, nome: r.nome, descricao: r.descricao ?? undefined, logo: r.logoUrl,
    tema: r.tema, avaliacaoGoogleUrl: r.avaliacaoGoogleUrl ?? undefined, idiomas: r.idiomas,
    horarios: r.horarios ?? undefined,
  };
}

/** Lista as identidades publicadas. */
export async function listarRestaurantes(): Promise<Restaurante[]> {
  "use cache";
  cacheTag("restaurantes");
  const linhas = await (await obterBanco()).select().from(restaurantes)
    .where(eq(restaurantes.publicado, true)).orderBy(restaurantes.slug);
  return linhas.map(paraRestaurante);
}

/** Busca a identidade pública por slug. */
export async function obterRestaurante(slug: string): Promise<Restaurante | null> {
  "use cache";
  cacheTag(`restaurante:${slug}`);
  const [linha] = await (await obterBanco()).select().from(restaurantes)
    .where(and(eq(restaurantes.slug, slug), eq(restaurantes.publicado, true)));
  return linha ? paraRestaurante(linha) : null;
}

/** Lista as categorias publicadas por ordem de exibição. */
export async function listarCategorias(restauranteSlug: string): Promise<Categoria[]> {
  "use cache";
  cacheTag(`restaurante:${restauranteSlug}`);
  const linhas = await (await obterBanco()).select({
    id: categorias.id, slug: categorias.slug, nome: categorias.nome, ordem: categorias.ordem, traducoes: categorias.traducoes,
  }).from(categorias).innerJoin(restaurantes, eq(restaurantes.id, categorias.restauranteId))
    .where(and(eq(restaurantes.slug, restauranteSlug), eq(restaurantes.publicado, true), eq(categorias.publicado, true)))
    .orderBy(categorias.ordem, categorias.slug);
  return linhas.map((categoria) => ({ ...categoria, restauranteSlug }));
}

/** Busca produtos visíveis em categorias e restaurantes publicados. */
async function consultarProdutos(restauranteSlug: string, produtoSlug?: string): Promise<Produto[]> {
  const linhas = await (await obterBanco()).select({
    produto: produtos, categoriaSlug: categorias.slug, modelo: modelos3d,
  }).from(produtos)
    .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
    .innerJoin(categorias, and(eq(categorias.id, produtos.categoriaId), eq(categorias.restauranteId, produtos.restauranteId)))
    .leftJoin(modelos3d, and(eq(modelos3d.produtoId, produtos.id), eq(modelos3d.restauranteId, produtos.restauranteId)))
    .where(and(eq(restaurantes.slug, restauranteSlug), eq(restaurantes.publicado, true),
      eq(categorias.publicado, true), eq(produtos.publicado, true),
      produtoSlug === undefined ? undefined : eq(produtos.slug, produtoSlug)))
    .orderBy(categorias.ordem, produtos.slug);
  // Chamado dentro de "use cache": a data fica guardada junto com a lista. O navegador
  // confere de novo com o dia dele, então a marcação de ontem some mesmo com o cache antigo.
  const hoje = hojeNoBrasil();
  return linhas.map(({ produto: p, categoriaSlug, modelo: m }) => ({
    id: p.id,
    restauranteSlug,
    categoriaSlug,
    slug: p.slug,
    nome: p.nome,
    descricao: p.descricao,
    traducoes: p.traducoes,
    precoCentavos: p.precoCentavos,
    dietas: p.dietas,
    alergenos: p.alergenos,
    foto: { url: p.fotoUrl, descricao: p.fotoDescricao, ilustrativa: p.fotoIlustrativa },
    esgotadoEm: p.esgotadoEm === hoje ? p.esgotadoEm : undefined,
    destaque: p.destaque,
    modelo: m && p.larguraCm !== null && p.profundidadeCm !== null && p.alturaCm !== null ? {
      glbUrl: urlModelo(m.glbChave, restauranteSlug, "glb"),
      usdzUrl: m.usdzChave ? urlModelo(m.usdzChave, restauranteSlug, "usdz") : undefined,
      posterUrl: m.posterUrl,
      dimensoes: { larguraCm: p.larguraCm, profundidadeCm: p.profundidadeCm, alturaCm: p.alturaCm },
      validacaoEscala: m.validacaoEscala,
      arHabilitado: m.arHabilitado && m.validacaoEscala !== "reprovada",
      origem: m.origem,
      credito: m.credito ?? undefined,
      // Marca do "Criar o 3D com uma foto" (selo "3D aproximado", ver selo-aproximado.ts).
      ...(m.medidasArquivo?.pratoDaFoto ? { pratoDaFoto: true } : {}),
    } : undefined,
  }));
}

/** Lista os produtos publicados do restaurante selecionado. */
export async function listarProdutos(restauranteSlug: string): Promise<Produto[]> {
  "use cache";
  cacheTag(`restaurante:${restauranteSlug}`);
  return consultarProdutos(restauranteSlug);
}

/** Busca um produto publicado dentro do restaurante selecionado. */
export async function obterProduto(restauranteSlug: string, produtoSlug: string): Promise<Produto | null> {
  "use cache";
  cacheTag(`restaurante:${restauranteSlug}`);
  const [produto] = await consultarProdutos(restauranteSlug, produtoSlug);
  return produto ?? null;
}
