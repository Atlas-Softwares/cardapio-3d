import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { and, eq, inArray, lt, lte, or, sql } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";

// DECISÃO: janela fixa de 15 minutos e bloqueio de 15 minutos a partir da última tentativa permitida.
const janelaMs = 15 * 60 * 1000;
const limiteEmail = 5;
const limiteIp = 30;

/** Retém a versão do contador reservada por uma tentativa. */
type ReservaEmail = Pick<typeof tentativasLogin.$inferSelect, "chave" | "total" | "expiraEm">;

/** Usa apenas um cabeçalho sobrescrito por um proxy confiável. */
export function identificarIp(cabecalhos: Pick<Headers, "get">) {
  const nome = process.env.LOGIN_IP_HEADER?.trim();
  const valor = nome && /^[a-z0-9-]+$/i.test(nome) ? cabecalhos.get(nome)?.trim() ?? "" : "";
  if (valor.includes("%")) return "desconhecido";
  switch (isIP(valor)) {
    case 4: return valor;
    case 6: {
      const normalizado = new URL(`http://[${valor}]/`).hostname.slice(1, -1);
      const mapeado = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(normalizado);
      if (!mapeado) return normalizado;
      const alto = Number.parseInt(mapeado[1], 16);
      const baixo = Number.parseInt(mapeado[2], 16);
      return [alto >> 8, alto & 255, baixo >> 8, baixo & 255].join(".");
    }
    // Sem um IP confiável, todas essas requisições compartilham um contador restritivo.
    default: return "desconhecido";
  }
}

/** Distingue os contadores e evita gravar o e-mail ou IP diretamente. */
function chaveTentativas(tipo: "ip" | "email", valor: string) {
  return `${tipo}:${createHash("sha256").update(valor).digest("hex")}`;
}

/** Reserva uma tentativa nos dois contadores em uma transação, antes de verificar a senha. */
export async function reservarTentativaLogin(email: string, ip: string, agora = new Date()): Promise<ReservaEmail> {
  const banco = await obterBanco();
  // Remove um lote de contadores vencidos sem bloquear os contadores da transação de login.
  await banco.delete(tentativasLogin).where(and(lte(tentativasLogin.expiraEm, agora), inArray(
    tentativasLogin.chave,
    banco.select({ chave: tentativasLogin.chave }).from(tentativasLogin)
      .where(lte(tentativasLogin.expiraEm, agora)).orderBy(tentativasLogin.expiraEm).limit(128),
  )));

  const expiraEm = new Date(agora.getTime() + janelaMs);
  return banco.transaction(async (tx) => {
    /** Incrementa ou abre a janela em uma única operação que serializa concorrentes no banco. */
    async function consumir(chave: string, limite: number) {
      const venceu = lte(tentativasLogin.expiraEm, agora);
      const novaExpiracao = sql.param(expiraEm, tentativasLogin.expiraEm);
      const [reserva] = await tx.insert(tentativasLogin).values({ chave, total: 1, expiraEm })
        .onConflictDoUpdate({
          target: tentativasLogin.chave,
          set: {
            total: sql`case when ${venceu} then 1 else ${tentativasLogin.total} + 1 end`,
            expiraEm: sql`case when ${venceu} or ${tentativasLogin.total} = ${limite - 1}
              then cast(${novaExpiracao} as timestamptz) else ${tentativasLogin.expiraEm} end`,
          },
          setWhere: or(venceu, lt(tentativasLogin.total, limite)),
        }).returning();
      if (!reserva) throw new Error("Limite de tentativas atingido. Tente novamente mais tarde.");
      return reserva;
    }

    await consumir(chaveTentativas("ip", ip), limiteIp);
    return consumir(chaveTentativas("email", email), limiteEmail);
  });
}

/** Limpa o contador do e-mail após sucesso, preservando tentativas mais recentes e o limite por IP. */
export async function limparTentativasEmail(reserva: ReservaEmail) {
  await (await obterBanco()).delete(tentativasLogin).where(and(
    eq(tentativasLogin.chave, reserva.chave),
    eq(tentativasLogin.total, reserva.total),
    eq(tentativasLogin.expiraEm, reserva.expiraEm),
  ));
}
