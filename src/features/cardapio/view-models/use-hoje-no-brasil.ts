"use client";

// Dia atual (horário de Brasília) no navegador, para "Esgotado hoje" virar sozinho à meia-noite.
import { useSyncExternalStore } from "react";
import { hojeNoBrasil } from "../models/disponibilidade";

/** Intervalo da conferência do dia (a virada da meia-noite aparece em até 1 minuto). */
const INTERVALO_MS = 60_000;

/** Avisa o React a cada minuto e quando a aba volta a ficar visível. */
function assinar(avisar: () => void) {
  const relogio = window.setInterval(avisar, INTERVALO_MS);
  document.addEventListener("visibilitychange", avisar);
  return () => {
    window.clearInterval(relogio);
    document.removeEventListener("visibilitychange", avisar);
  };
}

/** No servidor e na hidratação não há data: com Cache Components, ler o relógio ali quebraria o prerender. */
function semDataNoServidor() {
  return null;
}

/**
 * Devolve o dia de hoje (AAAA-MM-DD) no navegador, ou null no servidor e durante a hidratação.
 * Com null, a tela usa a marcação que o servidor já conferiu (estaEsgotado).
 */
export function useHojeNoBrasil(): string | null {
  return useSyncExternalStore(assinar, () => hojeNoBrasil(), semDataNoServidor);
}
