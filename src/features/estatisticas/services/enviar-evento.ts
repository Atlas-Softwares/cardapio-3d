import type { EventoCardapio } from "../models/evento";

/** Marcadores em memória usados quando o navegador bloqueia sessionStorage. */
const enviadosNaPagina = new Set<string>();

/** Enfileira uma vez por tipo e prato na aba. Os marcadores nunca saem do navegador. */
export function enviarEvento(evento: EventoCardapio) {
  if (typeof navigator.sendBeacon !== "function") return;
  const chave = `cardapio:evento:${evento.restaurante}/${evento.produto}/${evento.tipo}`;
  if (enviadosNaPagina.has(chave)) return;
  try {
    if (window.sessionStorage.getItem(chave) === "1") return;
  } catch {
    // DECISÃO: sem storage, a deduplicação vale até sair da página.
  }
  if (!navigator.sendBeacon("/api/eventos", JSON.stringify(evento))) return;
  enviadosNaPagina.add(chave);
  try {
    window.sessionStorage.setItem(chave, "1");
  } catch {
    // O envio já está na fila; a memória cobre esta página.
  }
}
