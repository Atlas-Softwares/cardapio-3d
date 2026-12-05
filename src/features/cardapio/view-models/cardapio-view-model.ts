// Dados prontos para a página do cardápio: seções por categoria com os cards.
import { ancoraDaCategoria, ordenarCategorias, type Categoria } from "../models/categoria";
import { formatarPreco } from "../models/preco";
import { temArDisponivel, type FotoProduto, type Produto } from "../models/produto";

/** Card de um produto na lista. */
export type CardProdutoViewModel = {
  /** Identificador único (chave da lista). */
  id: string;
  /** Nome do produto. */
  nome: string;
  /** Preço já formatado em reais. */
  preco: string;
  /** Foto de capa. */
  foto: FotoProduto;
  /** Link para a página do produto. */
  href: string;
  /** Mostra o selo "Ver em 3D" (modelo utilizável com AR habilitado). */
  ver3d: boolean;
};

/** Seção do cardápio (uma categoria). */
export type SecaoCardapioViewModel = {
  /** Slug da categoria. */
  slug: string;
  /** Nome da categoria. */
  nome: string;
  /** Id do elemento da seção, alvo da âncora. */
  ancora: string;
  /** Produtos da categoria. */
  produtos: CardProdutoViewModel[];
};

/** Converte um produto no card da lista. */
export function montarCardProduto(restauranteSlug: string, produto: Produto): CardProdutoViewModel {
  return {
    id: produto.id,
    nome: produto.nome,
    preco: formatarPreco(produto.precoCentavos),
    foto: produto.foto,
    href: `/${restauranteSlug}/${produto.slug}`,
    ver3d: temArDisponivel(produto),
  };
}

/**
 * Agrupa os produtos nas categorias, na ordem do cardápio.
 * Categorias sem produtos ficam de fora (não aparecem na navegação).
 * Só entram produtos do próprio restaurante.
 */
export function montarCardapio(
  restauranteSlug: string,
  categorias: readonly Categoria[],
  produtos: readonly Produto[],
): SecaoCardapioViewModel[] {
  return ordenarCategorias(categorias.filter((c) => c.restauranteSlug === restauranteSlug))
    .map((categoria) => ({
      slug: categoria.slug,
      nome: categoria.nome,
      ancora: ancoraDaCategoria(categoria.slug),
      produtos: produtos
        .filter((p) => p.restauranteSlug === restauranteSlug && p.categoriaSlug === categoria.slug)
        .map((p) => montarCardProduto(restauranteSlug, p)),
    }))
    .filter((secao) => secao.produtos.length > 0);
}
