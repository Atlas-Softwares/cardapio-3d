import { luminancia, type TemaRestaurante } from "@/features/cardapio/models/restaurante";

/** Calcula a razão de contraste entre texto e fundo do cardápio. */
export function contrasteDoTema(tema: TemaRestaurante): number {
  const texto = luminancia(tema.texto);
  const fundo = luminancia(tema.fundo);
  return (Math.max(texto, fundo) + 0.05) / (Math.min(texto, fundo) + 0.05);
}
