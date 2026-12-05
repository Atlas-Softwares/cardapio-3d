import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, or, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { obterBanco } from "../db/cliente";
import { membros, restaurantes, sessoes, usuarios } from "../db/schema";

export const COOKIE_SESSAO = "cardapio_sessao";
const duracaoSegundos = 7 * 24 * 60 * 60;

/** Transforma o token do cookie na chave armazenada. */
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Restringe credenciais provisórias ao prazo de troca pelo relógio do banco. */
export function senhaTemporariaVigente() {
  return gt(usuarios.senhaTemporariaExpiraEm, sql`clock_timestamp()`);
}

/** Cria uma sessão, conferindo se a credencial verificada no login ainda é válida. */
export async function criarSessao(usuarioId: string, senhaHashVerificada?: string) {
  const jar = await cookies();
  const anterior = jar.get(COOKIE_SESSAO)?.value;
  const banco = await obterBanco();
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + duracaoSegundos * 1000);
  await banco.transaction(async (tx) => {
    if (senhaHashVerificada !== undefined) {
      // Serializa a emissão de sessão com a atualização da senha e a revogação das sessões.
      const [conta] = await tx.select({ id: usuarios.id }).from(usuarios)
        .where(and(eq(usuarios.id, usuarioId), eq(usuarios.senhaHash, senhaHashVerificada),
          or(eq(usuarios.trocaObrigatoria, false), senhaTemporariaVigente())))
        .for("update");
      if (!conta) throw new Error("Credenciais inválidas.");
    }
    if (anterior) await tx.delete(sessoes).where(eq(sessoes.tokenHash, hashToken(anterior)));
    await tx.insert(sessoes).values({ usuarioId, tokenHash: hashToken(token), expiraEm });
  });
  jar.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: duracaoSegundos,
  });
}

/** Retorna apenas sessões válidas e ainda não expiradas. */
export async function lerSessao(aceitarProvisoria = false) {
  const sessao = await lerSessaoPorToken((await cookies()).get(COOKIE_SESSAO)?.value);
  return sessao?.trocaObrigatoria && !aceitarProvisoria ? null : sessao;
}

/** Resolve um token recebido no proxy ou nas rotas para a sessão vigente no banco. */
export async function lerSessaoPorToken(token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [sessao] = await (await obterBanco()).select({
    usuarioId: sessoes.usuarioId,
    expiraEm: sessoes.expiraEm,
    papel: usuarios.papel,
    trocaObrigatoria: usuarios.trocaObrigatoria,
  }).from(sessoes).innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(and(eq(sessoes.tokenHash, hashToken(token)), gt(sessoes.expiraEm, new Date()),
      or(eq(usuarios.trocaObrigatoria, false), senhaTemporariaVigente())));
  return sessao ?? null;
}

/** Revoga a sessão do servidor e apaga o cookie. */
export async function encerrarSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESSAO)?.value;
  if (token) await (await obterBanco()).delete(sessoes).where(eq(sessoes.tokenHash, hashToken(token)));
  jar.delete(COOKIE_SESSAO);
}

/** Lista os vínculos administrativos da sessão na ordem usada pelo painel. */
export async function listarRestaurantesAdministrados() {
  const sessao = await lerSessao();
  if (sessao?.papel !== "restaurante") return [];
  return (await obterBanco()).select({ slug: restaurantes.slug, nome: restaurantes.nome })
    .from(membros).innerJoin(restaurantes, eq(restaurantes.id, membros.restauranteId))
    .where(and(eq(membros.usuarioId, sessao.usuarioId), eq(membros.papel, "admin")))
    .orderBy(restaurantes.slug);
}

/** Resolve o restaurante exclusivamente pelo vínculo do usuário autenticado. */
export async function exigirAdminDe(restauranteSlug: string) {
  const sessao = await lerSessao();
  if (sessao?.papel !== "restaurante") throw new Error("Acesso administrativo negado.");
  const [vinculo] = await (await obterBanco()).select({ restauranteId: membros.restauranteId })
    .from(membros).innerJoin(restaurantes, eq(restaurantes.id, membros.restauranteId))
    .where(and(eq(membros.usuarioId, sessao.usuarioId), eq(membros.papel, "admin"), eq(restaurantes.slug, restauranteSlug)));
  if (!vinculo) throw new Error("Acesso administrativo negado.");
  return { ...vinculo, usuarioId: sessao.usuarioId };
}
