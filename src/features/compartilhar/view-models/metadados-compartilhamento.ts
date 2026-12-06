// Completa os metadados das páginas do restaurante para a prévia ao compartilhar o link.
import type { Metadata } from "next";
import { origemConfigurada } from "../models/compartilhamento";

/**
 * Acrescenta endereço canônico, URL do Open Graph e cartão do Twitter/X aos metadados.
 * - `metadataBase` vem de `NEXT_PUBLIC_SITE_URL`: sem ele o Next monta a imagem da prévia
 *   com o endereço do ambiente (Vercel) ou `localhost`.
 * - A imagem vem do `opengraph-image.tsx` da rota, que o Next põe em `og:image`.
 * - O cartão do X só define o formato grande: o Next copia título, descrição e imagem do
 *   Open Graph para `twitter:*` quando faltam (metadata-resolution-primitives do Next).
 * DECISÃO: sem `twitter-image` próprio; a prévia é gerada uma vez só e serve aos dois.
 */
export function comCompartilhamento(base: Metadata, caminho: string, origem = origemConfigurada()): Metadata {
  const og = base.openGraph ?? {};
  return {
    ...base,
    ...(origem ? { metadataBase: new URL(origem) } : {}),
    alternates: { canonical: caminho },
    openGraph: { ...og, url: caminho },
    twitter: { card: "summary_large_image" },
  };
}
