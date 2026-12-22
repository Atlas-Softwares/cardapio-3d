// Imagem de prévia do prato ao compartilhar o link (WhatsApp, redes, mensagens):
// foto, nome, preço e nome do restaurante, nas cores dele.
import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";

import { imagemParaPrevia } from "@/features/compartilhar/services/imagem-previa";
import { LARGURA_FOTO, TAMANHO_PREVIA, ajusteDaFoto, coresDaPrevia, montarPreviaProduto } from "@/features/compartilhar/view-models/previa-view-model";
import { previaProduto } from "@/features/compartilhar/views/previa-og";
import { obterProduto, obterRestaurante } from "@/features/cardapio/services/cardapio-service";

/** Texto alternativo fixo; o nome e o preço já estão no título e na descrição da página. */
export const alt = "Prévia do prato no cardápio: foto, nome, preço e restaurante";

/** Tamanho da imagem (padrão Open Graph). */
export const size = TAMANHO_PREVIA;

/** Formato da imagem. */
export const contentType = "image/png";

/** Gera a prévia; restaurante ou prato inexistente (ou não publicado) → 404. */
export default async function Image({ params }: { params: Promise<{ restaurante: string; produto: string }> }) {
  const { restaurante: restauranteSlug, produto: produtoSlug } = await params;
  const [restaurante, produto] = await Promise.all([obterRestaurante(restauranteSlug), obterProduto(restauranteSlug, produtoSlug)]);
  if (!restaurante || !produto) notFound();
  const foto = await imagemParaPrevia(produto.foto.url, {
    largura: LARGURA_FOTO, altura: TAMANHO_PREVIA.height, ajuste: ajusteDaFoto(produto.foto.url), fundo: coresDaPrevia(restaurante).superficie2,
  });
  return new ImageResponse(previaProduto(montarPreviaProduto(restaurante, produto, foto)), size);
}
