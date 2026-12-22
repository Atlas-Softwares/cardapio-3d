"use client";

import type { ProdutoDoEvento } from "../models/evento";
import { useEventoProduto } from "../view-models/use-eventos-produto";

/** Registra a visita somente quando a página é montada no navegador. */
export function EventoDeVista({ contexto }: {
  /** Identidade pública do prato visitado. */
  contexto: ProdutoDoEvento;
}) {
  useEventoProduto(contexto, "ver-produto");
  return null;
}
