// Categoria do cardápio (Entradas, Pratos, Bebidas...). Pertence a um restaurante.
import type { Traducoes } from "@/features/idiomas/models/idiomas";

/** Categoria de produtos de um restaurante. */
export type Categoria = {
  /** Identificador único. */
  id: string;
  /** Restaurante dono da categoria (isolamento entre restaurantes). */
  restauranteSlug: string;
  /** Identificador legível, usado na âncora da navegação (#categoria-<slug>). */
  slug: string;
  /** Nome exibido. */
  nome: string;
  /** Posição no cardápio (menor aparece primeiro). */
  ordem: number;
  /** Nome em inglês e espanhol, quando o restaurante traduziu. */
  traducoes?: Traducoes;
};

/** Ordena categorias pela posição definida pelo restaurante, sem alterar a lista original. */
export function ordenarCategorias(categorias: readonly Categoria[]): Categoria[] {
  return [...categorias].sort((a, b) => a.ordem - b.ordem);
}

/** Id do elemento HTML da seção da categoria, alvo das âncoras da navegação. */
export function ancoraDaCategoria(slug: string): string {
  return `categoria-${slug}`;
}
