"use client";

// Minuto atual no navegador, para o selo de horário virar sozinho (abrir/fechar) sem recarregar.
import { useSyncExternalStore } from "react";

/** Intervalo da conferência do relógio. */
const INTERVALO_MS = 30_000;

/** Avisa o React a cada 30 s e quando a aba volta a ficar visível. */
function assinar(avisar: () => void) {
  const relogio = window.setInterval(avisar, INTERVALO_MS);
  document.addEventListener("visibilitychange", avisar);
  return () => {
    window.clearInterval(relogio);
    document.removeEventListener("visibilitychange", avisar);
  };
}

/** Minuto (desde 1970) agora: o mesmo número durante o minuto, para não renderizar à toa. */
function minutoAtual() {
  return Math.floor(Date.now() / 60_000);
}

/** No servidor e na hidratação não há hora: com Cache Components, ler o relógio ali quebraria o prerender. */
function semHoraNoServidor() {
  return null;
}

/** Instante do minuto atual no navegador, ou null no servidor e durante a hidratação. */
export function useMinutoAtual(): Date | null {
  const minuto = useSyncExternalStore(assinar, minutoAtual, semHoraNoServidor);
  return minuto === null ? null : new Date(minuto * 60_000);
}
