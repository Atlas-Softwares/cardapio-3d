// Página do cardápio de um restaurante: categorias e produtos.
// Os slugs pré-gerados vêm do generateStaticParams do layout.
import { notFound } from "next/navigation";

import { listarCategorias, listarProdutos, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { montarCardapio } from "@/features/cardapio/view-models/cardapio-view-model";
import { CardapioView } from "@/features/cardapio/views/cardapio-view";

/** Props da página do cardápio. */
type CardapioPageProps = {
  /** Slug do restaurante na URL. */
  params: Promise<{ restaurante: string }>;
};

/** Monta o cardápio do restaurante; slug inexistente → 404. */
export default async function CardapioPage({ params }: CardapioPageProps) {
  const { restaurante: slug } = await params;
  const [restaurante, categorias, produtos] = await Promise.all([
    obterRestaurante(slug), listarCategorias(slug), listarProdutos(slug),
  ]);
  if (!restaurante) notFound();

  return <CardapioView nomeRestaurante={restaurante.nome} horarios={restaurante.horarios} secoes={montarCardapio(slug, categorias, produtos)} />;
}
