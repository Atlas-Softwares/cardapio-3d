"use client";

// "Produto não encontrado" dentro de um restaurante que existe. O not-found do
// Next não recebe params; o slug do restaurante vem da URL atual.
import { useParams } from "next/navigation";

import { NaoEncontradoView } from "./nao-encontrado-view";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

/** Tela de produto inexistente, com volta ao cardápio do restaurante da URL. */
export function ProdutoNaoEncontradoView() {
  const params = useParams<{ restaurante?: string }>();
  const slug = typeof params?.restaurante === "string" ? params.restaurante : null;
  const { t } = useIdioma();

  return (
    <NaoEncontradoView
      titulo={t.produto.naoEncontrado}
      mensagem={t.produto.naoEncontradoTexto}
      href={slug ? `/${encodeURIComponent(slug)}` : "/"}
      rotuloLink={slug ? t.produto.voltarAoCardapio : t.produto.verRestaurantes}
    />
  );
}
