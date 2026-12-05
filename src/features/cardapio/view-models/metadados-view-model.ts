// Metadados das páginas do restaurante (título da aba, descrição e prévia ao
// compartilhar o link em apps de mensagem).
import type { Metadata } from "next";

import type { Produto } from "../models/produto";
import type { Restaurante } from "../models/restaurante";

/** Tamanho máximo da descrição: buscadores e prévias cortam textos mais longos. */
export const LIMITE_DESCRICAO = 160;

/** Encurta o texto no limite, terminando em reticências quando corta. */
export function encurtarDescricao(texto: string, limite = LIMITE_DESCRICAO): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= limite) return limpo;
  return `${limpo.slice(0, limite - 1).trimEnd()}…`;
}

/**
 * Prévia (Open Graph) simples: título, descrição, nome do site e idioma.
 * DECISÃO: sem imagem por enquanto. Os logos e fotos são SVG, que WhatsApp e
 * redes sociais não mostram na prévia; entra quando houver fotos em JPG/PNG.
 */
function openGraph(titulo: string, descricao: string, restaurante: Restaurante): Metadata["openGraph"] {
  return { title: titulo, description: descricao, siteName: restaurante.nome, locale: "pt_BR", type: "website" };
}

/** Título da aba de toda página não encontrada (restaurante, produto ou endereço qualquer). */
export const TITULO_NAO_ENCONTRADO = "Página não encontrada — Cardápio 3D";

/**
 * Metadados de um restaurante inexistente. O layout de /[restaurante] gera os
 * metadados antes do notFound(); sem isto a aba ficava com o título padrão
 * "Cardápio 3D", diferente do 404 de produto.
 */
export function metadadosNaoEncontrado(): Metadata {
  return { title: TITULO_NAO_ENCONTRADO };
}

/** Metadados do cardápio do restaurante. */
export function metadadosRestaurante(restaurante: Restaurante): Metadata {
  const titulo = `Cardápio — ${restaurante.nome}`;
  const descricao = encurtarDescricao(
    restaurante.descricao ?? `Cardápio digital de ${restaurante.nome}, com pratos em 3D e realidade aumentada.`,
  );
  return { title: titulo, description: descricao, openGraph: openGraph(titulo, descricao, restaurante) };
}

/** Metadados da página de um produto. */
export function metadadosProduto(restaurante: Restaurante, produto: Produto): Metadata {
  const titulo = `${produto.nome} — ${restaurante.nome}`;
  const descricao = encurtarDescricao(produto.descricao || `${produto.nome} no cardápio de ${restaurante.nome}.`);
  return { title: titulo, description: descricao, openGraph: openGraph(titulo, descricao, restaurante) };
}
