"use client";

// Dica "Arraste para girar · pince para aproximar": aparece quando o 3D fica pronto
// e some depois de 4 s ou no primeiro toque no modelo (docs/DESIGN.md, seção 6, tela 4).
import { useEffect, useState } from "react";

/** Quanto tempo a dica fica na tela, em milissegundos. */
export const DURACAO_DICA_GESTO_MS = 4000;

/** Mostra a dica enquanto o 3D está pronto e ela não foi dispensada. */
export function useDicaGesto(pronto: boolean) {
  const [dispensada, setDispensada] = useState(false);

  useEffect(() => {
    if (!pronto || dispensada) return;
    const prazo = setTimeout(() => setDispensada(true), DURACAO_DICA_GESTO_MS);
    return () => clearTimeout(prazo);
  }, [pronto, dispensada]);

  return {
    /** Se a dica aparece agora. */
    visivel: pronto && !dispensada,
    /** Some com a dica (primeiro toque no modelo). */
    dispensar: () => setDispensada(true),
  };
}
