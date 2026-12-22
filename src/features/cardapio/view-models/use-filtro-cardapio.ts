"use client";

// Estado da busca e do filtro de 3D da página do cardápio (só no navegador).
import { DIETAS, opcoesAlimentares, type Dieta } from "../models/alimentacao";
import { contarProdutos, filtrarCardapio, type SecaoCardapioViewModel } from "./cardapio-view-model";
import { atualizarFiltroNaUrl, useFiltroDaUrl, useRestaurarCard } from "./navegacao-cardapio";

/** O que a tela do cardápio recebe do hook de filtro. */
export type FiltroCardapioState = {
  /** Dietas ativas na URL. */
  dietas: Dieta[];
  /** Liga ou desliga uma dieta. */
  alternarDieta: (valor: Dieta) => void;
  /** Texto atual da busca. */
  busca: string;
  /** Atualiza o texto da busca. */
  setBusca: (valor: string) => void;
  /** Filtro "Em 3D" ligado. */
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
  const { busca, so3d, dietas } = useFiltroDaUrl();
  useRestaurarCard(busca, so3d, dietas.join(","));
  const secoes = filtrarCardapio(secoesOriginais, { busca, so3d, dietas });

  return {
    busca,
    so3d,
    dietas,
    alternarDieta: (dieta) => atualizarFiltroNaUrl(busca, so3d, dietas.includes(dieta)
      ? dietas.filter((item) => item !== dieta)
      : opcoesAlimentares(DIETAS, [...dietas, dieta])),
    setBusca: (valor) => atualizarFiltroNaUrl(valor, so3d, dietas),
    alternarSo3d: () => atualizarFiltroNaUrl(busca, !so3d, dietas),
    limpar: () => atualizarFiltroNaUrl("", false),
    secoes,
    total: contarProdutos(secoes),
    filtrando: busca.trim() !== "" || so3d || dietas.length > 0,
  };
}
