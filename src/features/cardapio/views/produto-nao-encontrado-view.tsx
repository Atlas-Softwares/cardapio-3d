"use client";

// "Produto não encontrado" dentro de um restaurante que existe. O not-found do
// Next não recebe params; o slug do restaurante vem da URL atual.
import { useParams } from "next/navigation";

import { NaoEncontradoView } from "./nao-encontrado-view";

/** Tela de produto inexistente, com volta ao cardápio do restaurante da URL. */
export function ProdutoNaoEncontradoView() {
  const params = useParams<{ restaurante?: string }>();
  const slug = typeof params?.restaurante === "string" ? params.restaurante : null;

  return (
    <NaoEncontradoView
      titulo="Produto não encontrado"
      mensagem="Este item não está no cardápio. Ele pode ter saído do cardápio ou o endereço está incompleto."
      href={slug ? `/${encodeURIComponent(slug)}` : "/"}
      rotuloLink={slug ? "Voltar ao cardápio" : "Ver os restaurantes"}
    />
  );
}
