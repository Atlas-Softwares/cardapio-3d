"use client";

// Estado da busca e do filtro de 3D da página do cardápio (só no navegador).
import { useState } from "react";

import { contarProdutos, filtrarCardapio, type SecaoCardapioViewModel } from "./cardapio-view-model";

/** O que a tela do cardápio recebe do hook de filtro. */
export type FiltroCardapioState = {
  /** Texto atual da busca. */
  busca: string;
  /** Atualiza o texto da busca. */
  setBusca: (valor: string) => void;
  /** Filtro "Com visualização 3D" ligado. */
  so3d: boolean;
  /** Liga/desliga o filtro de 3D. */
  alternarSo3d: () => void;
  /** Limpa busca e filtro. */
  limpar: () => void;
  /** Seções depois do filtro. */
  secoes: SecaoCardapioViewModel[];
  /** Quantidade de produtos visíveis. */
  total: number;
  /** true quando há busca ou filtro ativo. */
  filtrando: boolean;
};

/** Guarda a busca e o filtro e devolve as seções visíveis. */
export function useFiltroCardapio(secoesOriginais: readonly SecaoCardapioViewModel[]): FiltroCardapioState {
  const [busca, setBusca] = useState("");
  const [so3d, setSo3d] = useState(false);
  const secoes = filtrarCardapio(secoesOriginais, { busca, so3d });

  return {
    busca,
    setBusca,
    so3d,
    alternarSo3d: () => setSo3d((ligado) => !ligado),
    limpar: () => {
      setBusca("");
      setSo3d(false);
    },
    secoes,
    total: contarProdutos(secoes),
    filtrando: busca.trim() !== "" || so3d,
  };
}
