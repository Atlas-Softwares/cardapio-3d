import "server-only";
import { createHmac } from "node:crypto";
import { and, eq, inArray, lt, lte, or, sql } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import { identificarIp } from "./limite-login";
import { segredoDosQr } from "./token-mesa";

// DECISÃO: janela fixa de 1 minuto. Por restaurante, 30 chamados (mais que um salão cheio
// pede num minuto, e cada mesa já espera 1 minuto entre chamados); por IP, 6.
/** Duração da janela dos contadores. */
export const JANELA_CHAMADOS_MS = 60_000;
/** Chamados por restaurante na janela. */
export const LIMITE_CHAMADOS_RESTAURANTE = 30;
/** Chamados por IP na janela. */
export const LIMITE_CHAMADOS_IP = 6;

/** Resultado da reserva: liberada, ou o tempo até a janela reabrir. */
export type ReservaChamado = { liberado: true } | { liberado: false; espera: number };

/** Dia em UTC, usado como sal do hash do IP. */
function diaUtc(agora: Date) {
  return agora.toISOString().slice(0, 10);
}

/**
 * Chave do contador de um IP sem guardar o IP: HMAC com sal diário (segredo dos QRs + dia).
 * O mesmo IP gera outra chave no dia seguinte, e sem o segredo não dá para testar IPs.
 */
export function chaveDoIp(ip: string, agora = new Date(), segredo = segredoDosQr() ?? "sem-segredo") {
  return `chamado:ip:${createHmac("sha256", segredo).update(`${diaUtc(agora)}:${ip}`).digest("hex")}`;
}

/** Chave do contador do restaurante (o id não é dado pessoal). */
function chaveDoRestaurante(restauranteId: string) {
  return `chamado:restaurante:${restauranteId}`;
}

/** Soma uma tentativa no contador; devolve null quando o limite da janela já foi atingido. */
async function consumir(chave: string, limite: number, agora: Date) {
  const banco = await obterBanco();
  const expiraEm = new Date(agora.getTime() + JANELA_CHAMADOS_MS);
  const venceu = lte(tentativasLogin.expiraEm, agora);
  const novaExpiracao = sql.param(expiraEm, tentativasLogin.expiraEm);
  const [reserva] = await banco.insert(tentativasLogin).values({ chave, total: 1, expiraEm })
    .onConflictDoUpdate({
      target: tentativasLogin.chave,
      set: {
        total: sql`case when ${venceu} then 1 else ${tentativasLogin.total} + 1 end`,
        expiraEm: sql`case when ${venceu} then cast(${novaExpiracao} as timestamptz) else ${tentativasLogin.expiraEm} end`,
      },
      setWhere: or(venceu, lt(tentativasLogin.total, limite)),
    }).returning();
  if (reserva) return null;
  const [atual] = await banco.select({ expiraEm: tentativasLogin.expiraEm }).from(tentativasLogin)
    .where(eq(tentativasLogin.chave, chave));
  return Math.max(1000, (atual?.expiraEm.getTime() ?? expiraEm.getTime()) - agora.getTime());
}

/**
 * Reserva um chamado nos contadores do IP e do restaurante. Chame só depois de conferir o
 * token da mesa: assim quem não tem um QR válido não gasta o limite do restaurante.
 * DECISÃO: sem um IP confiável (LOGIN_IP_HEADER ausente ou inválido), vale só o limite do
 * restaurante; um contador compartilhado por todos os clientes travaria o salão inteiro.
 */
export async function reservarChamado(
  restauranteId: string, cabecalhos: Pick<Headers, "get">, agora = new Date(),
): Promise<ReservaChamado> {
  const banco = await obterBanco();
  // Tira os contadores vencidos (de login e de chamados) em lotes pequenos.
  await banco.delete(tentativasLogin).where(and(lte(tentativasLogin.expiraEm, agora), inArray(
    tentativasLogin.chave,
    banco.select({ chave: tentativasLogin.chave }).from(tentativasLogin)
      .where(lte(tentativasLogin.expiraEm, agora)).orderBy(tentativasLogin.expiraEm).limit(128),
  )));
  const ip = identificarIp(cabecalhos);
  if (ip !== "desconhecido") {
    const espera = await consumir(chaveDoIp(ip, agora), LIMITE_CHAMADOS_IP, agora);
    if (espera !== null) return { liberado: false, espera };
  }
  const espera = await consumir(chaveDoRestaurante(restauranteId), LIMITE_CHAMADOS_RESTAURANTE, agora);
  return espera === null ? { liberado: true } : { liberado: false, espera };
}
