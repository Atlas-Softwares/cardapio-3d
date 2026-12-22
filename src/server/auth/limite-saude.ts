import "server-only";
import { chaveHashDoIp, consumirJanela, limparContadoresVencidos } from "./limite-janela";
import { identificarIp } from "./limite-login";

// DECISÃO: janela fixa de 1 minuto, 10 diagnósticos por IP e 30 no total. Um monitor de uptime
// chama 1 vez por minuto; quem confere o deploy à mão, poucas vezes. Cada chamada liberada abre o
// banco e faz um head no Blob (operação cobrada), então o total protege a cota da Vercel.
/** Duração da janela dos contadores. */
export const JANELA_SAUDE_MS = 60_000;
/** Diagnósticos por IP na janela. */
export const LIMITE_SAUDE_IP = 10;
/** Diagnósticos no total (todos os clientes) na janela. */
export const LIMITE_SAUDE_TOTAL = 30;
/** Prazo para o contador no banco responder antes de cair no contador em memória. */
export const PRAZO_CONTADOR_SAUDE_MS = 2000;
/** Máximo de chaves no contador em memória, para ele não crescer sem limite. */
const MAXIMO_CHAVES_MEMORIA = 1000;

/** Resultado da reserva: liberada, ou o tempo até a janela reabrir. */
export type ReservaSaude = { liberado: true } | { liberado: false; espera: number };

/** Contador em memória (desta instância), usado só quando o banco não responde. */
const memoria = new Map<string, { total: number; expiraEm: number }>();

/** Esvazia o contador em memória (só para testes). */
export function reiniciarContadorSaudeEmMemoria() {
  memoria.clear();
}

/** Mesma regra de consumirJanela, na memória da instância. */
function consumirNaMemoria(chave: string, limite: number, agora: Date): number | null {
  const instante = agora.getTime();
  for (const [outra, contador] of memoria) if (contador.expiraEm <= instante) memoria.delete(outra);
  const atual = memoria.get(chave);
  if (!atual) {
    if (memoria.size >= MAXIMO_CHAVES_MEMORIA) memoria.delete(memoria.keys().next().value!);
    memoria.set(chave, { total: 1, expiraEm: instante + JANELA_SAUDE_MS });
    return null;
  }
  if (atual.total >= limite) return Math.max(1000, atual.expiraEm - instante);
  atual.total += 1;
  return null;
}

/** Função que consome um contador: no banco ou na memória. */
type Consumir = (chave: string, limite: number) => Promise<number | null> | number | null;

/** Confere o IP (se houver um confiável) e depois o total, parando no primeiro que estourar. */
async function reservar(chaveIp: string | null, consumir: Consumir): Promise<ReservaSaude> {
  if (chaveIp) {
    const espera = await consumir(chaveIp, LIMITE_SAUDE_IP);
    if (espera !== null) return { liberado: false, espera };
  }
  const espera = await consumir("saude:total", LIMITE_SAUDE_TOTAL);
  return espera === null ? { liberado: true } : { liberado: false, espera };
}

/** Rejeita depois do prazo, para um banco travado não segurar o diagnóstico. */
function comPrazo<T>(promessa: Promise<T>, prazoMs: number): Promise<T> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new Error("Contador da saúde sem resposta.")), prazoMs);
  });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}

/**
 * Reserva um diagnóstico nos contadores do IP (HMAC com sal diário, LOGIN_IP_HEADER) e do total.
 * Sem IP confiável, vale só o total.
 * DECISÃO: os contadores ficam no tentativas_login, como os outros limites públicos. Se o banco
 * falhar ou passar de PRAZO_CONTADOR_SAUDE_MS, vale um contador em memória desta instância com os
 * mesmos limites: o diagnóstico continua respondendo (e mostra o banco fora) sem ficar ilimitado.
 */
export async function reservarSaude(cabecalhos: Pick<Headers, "get">, agora = new Date(), prazoMs = PRAZO_CONTADOR_SAUDE_MS): Promise<ReservaSaude> {
  const ip = identificarIp(cabecalhos);
  const chaveIp = ip === "desconhecido" ? null : chaveHashDoIp("saude:ip:", ip, agora);
  try {
    return await comPrazo((async () => {
      await limparContadoresVencidos(agora);
      return reservar(chaveIp, (chave, limite) => consumirJanela(chave, limite, agora, JANELA_SAUDE_MS));
    })(), prazoMs);
  } catch {
    return reservar(chaveIp, (chave, limite) => consumirNaMemoria(chave, limite, agora));
  }
}
