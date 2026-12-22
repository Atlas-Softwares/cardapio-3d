"use client";
// Lê a preferência do sistema por menos movimento (prefers-reduced-motion) e acompanha a troca.
import { useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

function assinar(avisar: () => void) {
  const lista = window.matchMedia(CONSULTA);
  lista.addEventListener("change", avisar);
  return () => lista.removeEventListener("change", avisar);
}

/**
 * `true` quando a pessoa pediu menos movimento. No servidor e na hidratação vale `true`:
 * nada se mexe até o navegador confirmar que pode.
 */
export function useMenosMovimento(): boolean {
  return useSyncExternalStore(
    assinar,
    () => window.matchMedia(CONSULTA).matches,
    () => true,
  );
}
