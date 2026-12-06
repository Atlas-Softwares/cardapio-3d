import "server-only";
import { and, eq } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { restaurantes } from "../db/schema";
import { chaveHashDoIp, consumirJanela, limparContadoresVencidos } from "./limite-janela";
import { identificarIp } from "./limite-login";

// DECISÃO: janela fixa de 1 minuto. Por IP, 60 eventos (quem navega abre poucos pratos por
// minuto, e cada página manda 1 a 3 eventos); por restaurante, 600 (um salão cheio olhando o
// cardápio ao mesmo tempo, com folga). Somam-se ao teto de 2.000 por prato, tipo e dia.
/** Duração da janela dos contadores. */
export const JANELA_EVENTOS_MS = 60_000;
/** Eventos por IP na janela. */
export const LIMITE_EVENTOS_IP = 60;
/** Eventos por restaurante na janela. */
export const LIMITE_EVENTOS_RESTAURANTE = 600;

/** Chave do contador de eventos de um IP, sem guardar o IP (HMAC com sal diário). */
export function chaveDoIpEventos(ip: string, agora = new Date()) {
  return chaveHashDoIp("evento:ip:", ip, agora);
}

/**
 * Diz se o evento pode ser contado: confere o limite do IP e, para um restaurante publicado,
 * o do restaurante. Restaurante inexistente ou oculto não cria contador (o evento seria
 * ignorado de qualquer jeito). Sem IP confiável, vale só o limite do restaurante, como nos chamados.
 */
export async function reservarEvento(restauranteSlug: string, cabecalhos: Pick<Headers, "get">, agora = new Date()) {
  await limparContadoresVencidos(agora);
  const ip = identificarIp(cabecalhos);
  if (ip !== "desconhecido" && await consumirJanela(chaveDoIpEventos(ip, agora), LIMITE_EVENTOS_IP, agora, JANELA_EVENTOS_MS) !== null) {
    return false;
  }
  const [restaurante] = await (await obterBanco()).select({ id: restaurantes.id }).from(restaurantes)
    .where(and(eq(restaurantes.slug, restauranteSlug), eq(restaurantes.publicado, true)));
  if (!restaurante) return false;
  const chave = `evento:restaurante:${restaurante.id}`;
  return await consumirJanela(chave, LIMITE_EVENTOS_RESTAURANTE, agora, JANELA_EVENTOS_MS) === null;
}
