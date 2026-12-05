// Dados prontos para a página inicial, que lista os restaurantes de demonstração.
import type { CSSProperties } from "react";

import { variaveisDoTema, type Restaurante } from "../models/restaurante";

/** Item da lista de restaurantes. */
export type RestauranteListaViewModel = {
  /** Slug (chave da lista). */
  slug: string;
  /** Nome do restaurante. */
  nome: string;
  /** URL do logo. */
  logo: string;
  /** Link para o cardápio. */
  href: string;
  /** Variáveis de tema do card, para mostrar a identidade de cada um. */
  estilo: CSSProperties;
};

/** Converte os restaurantes nos itens da lista da página inicial. */
export function montarListaRestaurantes(restaurantes: readonly Restaurante[]): RestauranteListaViewModel[] {
  return restaurantes.map((r) => ({
    slug: r.slug,
    nome: r.nome,
    logo: r.logo,
    href: `/${r.slug}`,
    estilo: variaveisDoTema(r.tema) as CSSProperties,
  }));
}
