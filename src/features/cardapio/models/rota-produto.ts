// Reconhece, só pelo caminho da URL, a rota pública de um produto
// (/<restaurante>/<produto>). Usado pelo proxy antes de qualquer renderização.
import { slugReservado } from "./restaurante";

/** Formato de slug aceito nas URLs do cardápio: minúsculas, números e hífens. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Arquivos de metadata do Next que vivem em /<restaurante>/<arquivo> (prévia do cardápio
 * ao compartilhar). Não são pratos: o proxy não pode responder 404 para eles.
 * DECISÃO: um prato com esse slug ficaria escondido atrás do arquivo; o risco é aceito
 * (nenhum nome de prato vira "opengraph-image").
 */
const ARQUIVOS_DO_RESTAURANTE = new Set(["opengraph-image", "twitter-image", "icon", "apple-icon"]);

/** Restaurante e produto lidos da URL. */
export type RotaProduto = {
  /** Slug do restaurante (primeiro segmento). */
  restauranteSlug: string;
  /** Slug do produto (segundo segmento). */
  produtoSlug: string;
};

/**
 * Devolve restaurante e produto quando o caminho tem exatamente dois segmentos
 * no formato de slug e o primeiro não é reservado; senão `null`. Arquivos
 * (com ponto, como /modelos/logo.svg), rotas do sistema e /_next ficam de fora.
 */
export function extrairRotaProduto(caminho: string): RotaProduto | null {
  const segmentos = caminho.replace(/\/+$/, "").split("/").slice(1);
  if (segmentos.length !== 2) return null;
  const [restauranteSlug, produtoSlug] = segmentos;
  if (!SLUG.test(restauranteSlug) || !SLUG.test(produtoSlug) || slugReservado(restauranteSlug)) return null;
  if (ARQUIVOS_DO_RESTAURANTE.has(produtoSlug)) return null;
  return { restauranteSlug, produtoSlug };
}
