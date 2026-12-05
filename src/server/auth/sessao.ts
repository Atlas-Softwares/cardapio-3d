import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { obterBanco } from "../db/cliente";
import { membros, restaurantes, sessoes } from "../db/schema";

const cookieSessao = "cardapio_sessao";
const duracaoSegundos = 7 * 24 * 60 * 60;

/** Transforma o token do cookie na chave armazenada. */
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Cria uma sessão para um usuário já autenticado e substitui o token anterior. */
export async function criarSessao(usuarioId: string) {
  const jar = await cookies();
  const anterior = jar.get(cookieSessao)?.value;
  const banco = await obterBanco();
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + duracaoSegundos * 1000);
  await banco.transaction(async (tx) => {
    if (anterior) await tx.delete(sessoes).where(eq(sessoes.tokenHash, hashToken(anterior)));
    await tx.insert(sessoes).values({ usuarioId, tokenHash: hashToken(token), expiraEm });
  });
  jar.set(cookieSessao, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: duracaoSegundos,
  });
}

/** Retorna apenas sessões válidas e ainda não expiradas. */
export async function lerSessao() {
  const token = (await cookies()).get(cookieSessao)?.value;
  if (!token) return null;
  const [sessao] = await (await obterBanco()).select({
    usuarioId: sessoes.usuarioId,
    expiraEm: sessoes.expiraEm,
  }).from(sessoes).where(and(eq(sessoes.tokenHash, hashToken(token)), gt(sessoes.expiraEm, new Date())));
  return sessao ?? null;
}

/** Revoga a sessão do servidor e apaga o cookie. */
export async function encerrarSessao() {
  const jar = await cookies();
  const token = jar.get(cookieSessao)?.value;
  if (token) await (await obterBanco()).delete(sessoes).where(eq(sessoes.tokenHash, hashToken(token)));
  jar.delete(cookieSessao);
}

/** Resolve o restaurante exclusivamente pelo vínculo do usuário autenticado. */
export async function exigirAdminDe(restauranteSlug: string) {
  const sessao = await lerSessao();
  if (!sessao) throw new Error("Acesso administrativo negado.");
  const [vinculo] = await (await obterBanco()).select({ restauranteId: membros.restauranteId })
    .from(membros).innerJoin(restaurantes, eq(restaurantes.id, membros.restauranteId))
    .where(and(eq(membros.usuarioId, sessao.usuarioId), eq(membros.papel, "admin"), eq(restaurantes.slug, restauranteSlug)));
  if (!vinculo) throw new Error("Acesso administrativo negado.");
  return { ...vinculo, usuarioId: sessao.usuarioId };
}
