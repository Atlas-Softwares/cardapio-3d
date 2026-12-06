// Imagem de prévia do cardápio do restaurante ao compartilhar o link: logo, nome e descrição.
import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";

import { imagemParaPrevia } from "@/features/compartilhar/services/imagem-previa";
import { LADO_LOGO, TAMANHO_PREVIA, coresDaPrevia, montarPreviaRestaurante } from "@/features/compartilhar/view-models/previa-view-model";
import { previaRestaurante } from "@/features/compartilhar/views/previa-og";
import { obterRestaurante } from "@/features/cardapio/services/cardapio-service";

/** Texto alternativo fixo; o nome do restaurante já está no título da página. */
export const alt = "Prévia do cardápio: logo, nome e descrição do restaurante";

/** Tamanho da imagem (padrão Open Graph). */
export const size = TAMANHO_PREVIA;

/** Formato da imagem. */
export const contentType = "image/png";

/** Gera a prévia; restaurante inexistente ou não publicado → 404. */
export default async function Image({ params }: { params: Promise<{ restaurante: string }> }) {
  const restaurante = await obterRestaurante((await params).restaurante);
  if (!restaurante) notFound();
  const logo = await imagemParaPrevia(restaurante.logo, {
    largura: LADO_LOGO, altura: LADO_LOGO, ajuste: "contain", fundo: coresDaPrevia(restaurante).superficie,
  });
  return new ImageResponse(previaRestaurante(montarPreviaRestaurante(restaurante, logo)), size);
}
