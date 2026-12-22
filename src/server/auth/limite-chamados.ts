import "server-only";
import { chaveHashDoIp, consumirJanela, limparContadoresVencidos } from "./limite-janela";
import { identificarIp } from "./limite-login";
import { segredoDosQr } from "./token-mesa";

// DECISÃO: janela fixa de 1 minuto. Por restaurante, 30 chamados (mais que um salão cheio
// pede num minuto, e cada mesa já espera 1 minuto entre chamados); por IP, 6.
/** Duração da janela dos contadores. */
export const JANELA_CHAMADOS_MS = 60_000;
/** Chamados por restaurante na janela. */
export const LIMITE_CHAMADOS_RESTAURANTE = 30;
/** Chamados por IP (IPv6: por rede /64) na janela. */
export const LIMITE_CHAMADOS_IP = 6;
/**
 * Tentativas por mesa na janela.
 * DECISÃO: o QR de uma mesa fica à vista de qualquer cliente; sem este teto, uma pessoa com um
 * único QR (trocando de IP) gastaria o limite do restaurante e travaria os chamados do salão.
 * A mesa só grava 1 chamado por minuto, então 3 tentativas cobrem toques repetidos e outro motivo.
 */
export const LIMITE_CHAMADOS_MESA = 3;

/** Resultado da reserva: liberada, ou o tempo até a janela reabrir. */
export type ReservaChamado = { liberado: true } | { liberado: false; espera: number };

/** Chave do contador de chamados de um IP, sem guardar o IP (HMAC com sal diário). */
export function chaveDoIp(ip: string, agora = new Date(), segredo = segredoDosQr() ?? "sem-segredo") {
  return chaveHashDoIp("chamado:ip:", ip, agora, segredo);
}

/** Chave do contador de uma mesa do restaurante. */
function chaveDaMesa(restauranteId: string, mesa: number) {
  return `chamado:mesa:${restauranteId}:${mesa}`;
}

/** Chave do contador do restaurante (o id não é dado pessoal). */
function chaveDoRestaurante(restauranteId: string) {
  return `chamado:restaurante:${restauranteId}`;
}

/**
 * Reserva um chamado nos contadores do IP, da mesa e do restaurante, nessa ordem. Chame só depois
 * de conferir o token da mesa: assim quem não tem um QR válido não gasta o limite do restaurante.
 * DECISÃO: sem um IP confiável (LOGIN_IP_HEADER ausente ou inválido), vale só o limite do
 * restaurante; um contador compartilhado por todos os clientes travaria o salão inteiro.
 */
export async function reservarChamado(
  restauranteId: string, mesa: number, cabecalhos: Pick<Headers, "get">, agora = new Date(),
): Promise<ReservaChamado> {
  await limparContadoresVencidos(agora);
  const ip = identificarIp(cabecalhos);
  if (ip !== "desconhecido") {
    const espera = await consumirJanela(chaveDoIp(ip, agora), LIMITE_CHAMADOS_IP, agora, JANELA_CHAMADOS_MS);
    if (espera !== null) return { liberado: false, espera };
  }
  const esperaMesa = await consumirJanela(chaveDaMesa(restauranteId, mesa), LIMITE_CHAMADOS_MESA, agora, JANELA_CHAMADOS_MS);
  if (esperaMesa !== null) return { liberado: false, espera: esperaMesa };
  const espera = await consumirJanela(chaveDoRestaurante(restauranteId), LIMITE_CHAMADOS_RESTAURANTE, agora, JANELA_CHAMADOS_MS);
  return espera === null ? { liberado: true } : { liberado: false, espera };
}
