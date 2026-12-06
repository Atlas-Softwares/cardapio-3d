// Dados prontos para a página do cardápio: seções por categoria com os cards.
import { traduzirCampo, type Idioma, type Traducoes } from "@/features/idiomas/models/idiomas";
import type { Dieta } from "../models/alimentacao";
import { ancoraDaCategoria, ordenarCategorias, type Categoria } from "../models/categoria";
import { estaEsgotado } from "../models/disponibilidade";
import { formatarPreco } from "../models/preco";
import { temModeloUtilizavel, type FotoProduto, type Produto } from "../models/produto";

/** Card de um produto na lista. */
export type CardProdutoViewModel = {
  /** Dietas declaradas no produto. */
  dietas?: Dieta[];
  /** Identificador único (chave da lista). */
  id: string;
  /** Nome do produto. */
  nome: string;
  /** Descrição curta (o card mostra 1 linha; vazia quando o produto não tem). */
  descricao: string;
  /** Nome e descrição em inglês e espanhol, aplicados no navegador conforme o idioma. */
  traducoes?: Traducoes;
  /** Preço já formatado em reais. */
  preco: string;
  /** Foto de capa. */
  foto: FotoProduto;
  /** Link para a página do produto. */
  href: string;
  /**
   * Tem modelo 3D utilizável na página: mostra o selo "Disponível em 3D" e entra
   * no filtro "Em 3D".
   * DECISÃO (docs/DESIGN.md, Fase 2): o selo segue o modelo utilizável, como o
   * filtro e a descrição do componente no Figma. Antes exigia o AR ligado; um prato
   * com 3D e AR desligado gira na página, então também está "disponível em 3D".
   */
  tem3d: boolean;
  /** Dia (Brasília) da marcação de esgotado que o servidor entregou; ausente se disponível. */
  esgotadoEm?: string;
  /** Marcado pelo restaurante para a seção "Destaques". */
  destaque?: boolean;
  /** Esgotado no dia do aparelho; preenchido por aplicarDisponibilidade. */
  esgotado?: boolean;
};

/** Seção do cardápio (uma categoria). */
export type SecaoCardapioViewModel = {
  /** Slug da categoria. */
  slug: string;
  /** Nome da categoria. */
  nome: string;
  /** Nome da categoria em inglês e espanhol. */
  traducoes?: Traducoes;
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
    descricao: produto.descricao.trim(),
    traducoes: produto.traducoes,
    preco: formatarPreco(produto.precoCentavos),
    foto: produto.foto,
    href: `/${restauranteSlug}/${produto.slug}`,
    tem3d: temModeloUtilizavel(produto),
    dietas: produto.dietas,
    esgotadoEm: produto.esgotadoEm,
    destaque: produto.destaque,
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
      traducoes: categoria.traducoes,
      ancora: ancoraDaCategoria(categoria.slug),
      produtos: produtos
        .filter((p) => p.restauranteSlug === restauranteSlug && p.categoriaSlug === categoria.slug)
        .map((p) => montarCardProduto(restauranteSlug, p)),
    }))
    .filter((secao) => secao.produtos.length > 0);
}

/** Seções do dia e a seção "Destaques" do topo. */
export type CardapioDoDia = {
  /** Seções com os esgotados marcados e no fim de cada categoria. */
  secoes: SecaoCardapioViewModel[];
  /** Pratos em destaque disponíveis hoje, na ordem do cardápio. */
  destaques: CardProdutoViewModel[];
};

/**
 * Aplica o dia atual ao cardápio: marca os esgotados, leva-os para o fim da categoria
 * (mantendo a ordem dos demais) e separa os destaques.
 * `hoje` null = ainda no servidor; vale a marcação que veio da consulta.
 * DECISÃO: prato esgotado continua aparecendo na busca e nos filtros (o cliente vê que
 * existe e que acabou hoje), mas sai da seção Destaques: destacar o que não tem não ajuda.
 * DECISÃO: o destaque também fica na categoria dele; a seção Destaques é um atalho.
 */
export function aplicarDisponibilidade(secoes: readonly SecaoCardapioViewModel[], hoje: string | null): CardapioDoDia {
  const doDia = secoes.map((secao) => {
    const produtos = secao.produtos.map((produto) => ({ ...produto, esgotado: estaEsgotado(produto.esgotadoEm, hoje) }));
    return { ...secao, produtos: [...produtos.filter((p) => !p.esgotado), ...produtos.filter((p) => p.esgotado)] };
  });
  const destaques = doDia.flatMap((secao) => secao.produtos.filter((p) => p.destaque && !p.esgotado));
  return { secoes: doDia, destaques };
}

/**
 * Põe nomes e descrições das seções no idioma escolhido; sem tradução, fica o português.
 * Roda antes do filtro, para a busca comparar com o nome que o cliente está lendo.
 */
export function traduzirSecoes(secoes: readonly SecaoCardapioViewModel[], idioma: Idioma): SecaoCardapioViewModel[] {
  if (idioma === "pt") return [...secoes];
  return secoes.map((secao) => ({
    ...secao,
    nome: traduzirCampo(secao.nome, secao.traducoes, idioma, "nome"),
    produtos: secao.produtos.map((produto) => ({
      ...produto,
      nome: traduzirCampo(produto.nome, produto.traducoes, idioma, "nome"),
      descricao: traduzirCampo(produto.descricao, produto.traducoes, idioma, "descricao"),
    })),
  }));
}

/** Critérios de filtro escolhidos pelo cliente na página do cardápio. */
export type FiltroCardapio = {
  /** Dietas que o prato precisa atender em conjunto. */
  dietas?: readonly Dieta[];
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
 * DECISÃO: o filtro "Em 3D" usa o modelo utilizável (3D na página), mesmo que o
 * AR esteja desligado; o selo do card segue a mesma regra.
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
        // DECISÃO: cada dieta selecionada deve estar declarada no produto.
        (p) => (!filtro.so3d || p.tem3d) && (termo === "" || normalizarBusca(p.nome).includes(termo)) &&
          (filtro.dietas?.every((dieta) => p.dietas?.includes(dieta)) ?? true),
      ),
    }))
    .filter((secao) => secao.produtos.length > 0);
}

/** Conta os produtos de todas as seções. */
export function contarProdutos(secoes: readonly SecaoCardapioViewModel[]): number {
  return secoes.reduce((total, secao) => total + secao.produtos.length, 0);
}
