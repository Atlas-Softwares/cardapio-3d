// Página de um produto: foto, descrição, preço e, quando houver modelo, o
// encaixe do visualizador 3D (data-slot="visualizador-3d") e as medidas reais.
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { listarProdutos, obterProduto, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { metadadosProduto } from "@/features/cardapio/view-models/metadados-view-model";
import { montarDetalheProduto } from "@/features/cardapio/view-models/produto-view-model";
import { ProdutoView } from "@/features/cardapio/views/produto-view";

/** Parâmetros da rota /[restaurante]/[produto]. */
type ParamsProduto = Promise<{ restaurante: string; produto: string }>;

/** Props da página do produto. */
type ProdutoPageProps = {
  /** Slugs do restaurante e do produto na URL. */
  params: ParamsProduto;
};

/**
 * Pré-gera os produtos de cada restaurante (chamado uma vez por restaurante
 * vindo do layout). Produto de outro restaurante nunca entra na lista.
 */
export async function generateStaticParams({ params }: { params: { restaurante: string } }) {
  return (await listarProdutos(params.restaurante)).map((p) => ({ produto: p.slug }));
}

/** Título, descrição e prévia de compartilhamento do produto. */
export async function generateMetadata({ params }: { params: ParamsProduto }): Promise<Metadata> {
  const { restaurante: restauranteSlug, produto: produtoSlug } = await params;
  const [restaurante, produto] = await Promise.all([
    obterRestaurante(restauranteSlug),
    obterProduto(restauranteSlug, produtoSlug),
  ]);
  return restaurante && produto ? metadadosProduto(restaurante, produto) : {};
}

/** Detalhe do produto; restaurante ou produto inexistente (ou de outro restaurante) → 404. */
export default async function ProdutoPage({ params }: ProdutoPageProps) {
  const { restaurante: restauranteSlug, produto: produtoSlug } = await params;
  const produto = await obterProduto(restauranteSlug, produtoSlug);
  if (!produto) notFound();

  return <ProdutoView produto={montarDetalheProduto(restauranteSlug, produto)} />;
}
