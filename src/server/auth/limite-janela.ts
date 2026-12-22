import "server-only";
import { createHmac } from "node:crypto";
import { and, eq, inArray, lt, lte, or, sql } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import { segredoDosQr } from "./token-mesa";

// Contadores de janela fixa no tentativas_login, usados pelos limites públicos
// (chamados de mesa e eventos de estatística). Cada chave é uma linha que expira sozinha.

/** Dia em UTC, usado como sal do hash do IP. */
function diaUtc(agora: Date) {
  return agora.toISOString().slice(0, 10);
}

/**
 * Origem usada nos limites públicos: o IPv4 inteiro ou, no IPv6, só a rede /64.
 * DECISÃO: uma casa ou um celular recebe uma /64 inteira e troca o endereço à vontade;
 * contar cada IPv6 separado deixaria uma pessoa só passar do limite por IP.
 */
export function origemDoIp(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [esquerda, direita = ""] = ip.split("::");
  const partes = (texto: string) => (texto ? texto.split(":") : []);
  const inicio = partes(esquerda);
  const fim = partes(direita);
  const grupos = ip.includes("::") ? [...inicio, ...Array(8 - inicio.length - fim.length).fill("0"), ...fim] : inicio;
  return `${grupos.slice(0, 4).map((grupo) => grupo.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * Chave de um contador por IP sem guardar o IP: HMAC com sal diário (segredo dos QRs + dia).
 * O mesmo IP gera outra chave no dia seguinte, e sem o segredo não dá para testar IPs.
 * IPv6 conta pela rede /64 (origemDoIp).
 */
export function chaveHashDoIp(prefixo: string, ip: string, agora = new Date(), segredo = segredoDosQr() ?? "sem-segredo") {
  return `${prefixo}${createHmac("sha256", segredo).update(`${diaUtc(agora)}:${origemDoIp(ip)}`).digest("hex")}`;
}

/** Tira os contadores vencidos (de login e dos limites públicos) em lotes pequenos. */
export async function limparContadoresVencidos(agora: Date) {
  const banco = await obterBanco();
  await banco.delete(tentativasLogin).where(and(lte(tentativasLogin.expiraEm, agora), inArray(
    tentativasLogin.chave,
    banco.select({ chave: tentativasLogin.chave }).from(tentativasLogin)
      .where(lte(tentativasLogin.expiraEm, agora)).orderBy(tentativasLogin.expiraEm).limit(128),
  )));
}

/**
 * Soma uma tentativa no contador da chave. Devolve null quando passou, ou a espera em ms
 * até a janela reabrir quando o limite já foi atingido (mínimo de 1 s).
 */
export async function consumirJanela(chave: string, limite: number, agora: Date, janelaMs: number): Promise<number | null> {
  const banco = await obterBanco();
  const expiraEm = new Date(agora.getTime() + janelaMs);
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
