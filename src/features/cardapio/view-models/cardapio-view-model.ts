// Dados prontos para a página do cardápio: seções por categoria com os cards.
import { ancoraDaCategoria, ordenarCategorias, type Categoria } from "../models/categoria";
import { formatarPreco } from "../models/preco";
import { temArDisponivel, temModeloUtilizavel, type FotoProduto, type Produto } from "../models/produto";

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
  /** Tem modelo 3D utilizável na página (usado pelo filtro "Com visualização 3D"). */
  tem3d: boolean;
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
    tem3d: temModeloUtilizavel(produto),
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

/** Critérios de filtro escolhidos pelo cliente na página do cardápio. */
export type FiltroCardapio = {
  /** Texto digitado na busca (compara só com o nome do produto). */
  busca: string;
  /** Mostra só produtos com visualização 3D. */
  so3d: boolean;
};

/** Padroniza um texto para a busca: sem acentos, minúsculo e sem espaços nas pontas. */
export function normalizarBusca(texto: string): string {
  // NFD separa a letra do acento; a faixa U+0300–U+036F remove os acentos soltos.
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/**
 * Aplica a busca por nome e o filtro de 3D às seções, no próprio navegador (sem rede).
 * A busca ignora acentos e maiúsculas. Seções que ficam sem produtos somem,
 * e com elas a âncora na navegação.
 * DECISÃO: o filtro "Com visualização 3D" usa o modelo utilizável (3D na página),
 * mesmo que o AR esteja desligado; o selo do card continua exigindo AR.
 */
export function filtrarCardapio(
  secoes: readonly SecaoCardapioViewModel[],
  filtro: FiltroCardapio,
): SecaoCardapioViewModel[] {
  const termo = normalizarBusca(filtro.busca);
  return secoes
    .map((secao) => ({
      ...secao,
      produtos: secao.produtos.filter(
        (p) => (!filtro.so3d || p.tem3d) && (termo === "" || normalizarBusca(p.nome).includes(termo)),
      ),
    }))
    .filter((secao) => secao.produtos.length > 0);
}

/** Conta os produtos de todas as seções. */
export function contarProdutos(secoes: readonly SecaoCardapioViewModel[]): number {
  return secoes.reduce((total, secao) => total + secao.produtos.length, 0);
}
