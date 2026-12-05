import "server-only";

import { randomBytes } from "node:crypto";
import { and, eq, lt, lte, or, sql } from "drizzle-orm";
import { validarSlugRestaurante, lerTemaInicial, type RestaurantePlataforma } from "@/features/plataforma/models/plataforma";
import { lerSessao } from "../auth/sessao";
import { gerarHashSenha } from "../auth/senha";
import { obterBanco } from "../db/cliente";
import { membros, restaurantes, sessoes, tentativasLogin, usuarios } from "../db/schema";

/** Prazo contado a partir de cada emissão da senha provisória. */
const validadeConviteMs = 72 * 60 * 60 * 1000;

/** Recusa IDs em formato inválido antes de consultar o banco. */
function validarIdRestaurante(id: string) {
  if (typeof id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Restaurante indisponível.");
  }
}

/** Exige uma sessão com o papel global de plataforma. */
async function exigirPlataforma() {
  const sessao = await lerSessao();
  if (sessao?.papel !== "plataforma") throw new Error("Acesso à plataforma negado.");
  return sessao;
}

/** Reserva uma tentativa antes do cálculo do hash e da consulta da conta convidada. */
async function reservarConvite(usuarioId: string) {
  // DECISÃO: cinco tentativas por operador em uma janela de um minuto, inclusive convites recusados pelo banco.
  const limite = 5;
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + 60_000);
  const venceu = lte(tentativasLogin.expiraEm, agora);
  const novaExpiracao = sql.param(expiraEm, tentativasLogin.expiraEm);
  const [reserva] = await (await obterBanco()).insert(tentativasLogin)
    .values({ chave: `convite:${usuarioId}`, total: 1, expiraEm })
    .onConflictDoUpdate({
      target: tentativasLogin.chave,
      set: {
        total: sql`case when ${venceu} then 1 else ${tentativasLogin.total} + 1 end`,
        expiraEm: sql`case when ${venceu} then cast(${novaExpiracao} as timestamptz) else ${tentativasLogin.expiraEm} end`,
      },
      setWhere: or(venceu, lt(tentativasLogin.total, limite)),
    }).returning();
  if (!reserva) throw new Error("Limite de convites atingido. Tente novamente mais tarde.");
}

/** Lista todos os restaurantes, inclusive os que ainda estão em preparação. */
export async function listarRestaurantesDaPlataforma(): Promise<RestaurantePlataforma[]> {
  await exigirPlataforma();
  return (await obterBanco()).select({
    id: restaurantes.id, slug: restaurantes.slug, nome: restaurantes.nome, publicado: restaurantes.publicado,
  }).from(restaurantes).orderBy(restaurantes.nome, restaurantes.slug);
}

/** Cria uma marca com tema inicial e cardápio aguardando publicação. */
export async function criarRestauranteDaPlataforma(dados: FormData) {
  await exigirPlataforma();
  const nome = String(dados.get("nome") ?? "").trim();
  if (!nome || nome.length > 100) throw new Error("Informe um nome de até 100 caracteres.");
  const slug = validarSlugRestaurante(String(dados.get("slug") ?? ""));
  const tema = lerTemaInicial(dados);
  const [criado] = await (await obterBanco()).insert(restaurantes).values({
    nome, slug, tema, logoUrl: "/marca-restaurante-padrao.svg",
    // DECISÃO: o restaurante prepara o cardápio antes de aparecer na lista pública.
    publicado: false,
  }).onConflictDoNothing({ target: restaurantes.slug }).returning();
  if (!criado) throw new Error("Já existe um restaurante com esse endereço.");
  return { id: criado.id, slug: criado.slug };
}

/** Publica ou retira o cardápio, devolvendo o slug para atualizar o cache. */
export async function publicarRestauranteDaPlataforma(id: string, publicado: boolean) {
  await exigirPlataforma();
  validarIdRestaurante(id);
  if (typeof publicado !== "boolean") throw new Error("Estado de publicação inválido.");
  const [atualizado] = await (await obterBanco()).update(restaurantes).set({ publicado })
    .where(eq(restaurantes.id, id)).returning();
  if (!atualizado) throw new Error("Restaurante indisponível.");
  return atualizado.slug;
}

/** Convida para o restaurante ou reemite a senha de um vínculo ainda provisório. */
export async function convidarAdminDaPlataforma(restauranteId: string, entrada: string) {
  const { usuarioId } = await exigirPlataforma();
  validarIdRestaurante(restauranteId);
  const email = entrada.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) throw new Error("Informe um e-mail válido.");
  await reservarConvite(usuarioId);

  const banco = await obterBanco();
  const senhaTemporaria = randomBytes(24).toString("base64url");
  const senhaHash = await gerarHashSenha(senhaTemporaria);
  return banco.transaction(async (tx) => {
    const [restaurante] = await tx.select({ id: restaurantes.id }).from(restaurantes).where(eq(restaurantes.id, restauranteId));
    if (!restaurante) throw new Error("Restaurante indisponível.");
    const [criado] = await tx.insert(usuarios).values({
      email, nome: email, senhaHash, papel: "restaurante", trocaObrigatoria: true,
      // DECISÃO: o convite tem validade de 72 horas a partir da emissão.
      senhaTemporariaExpiraEm: new Date(Date.now() + validadeConviteMs),
    }).onConflictDoNothing({ target: usuarios.email }).returning();
    const conta = criado ?? (await tx.select({ id: usuarios.id, papel: usuarios.papel }).from(usuarios)
      .where(eq(usuarios.email, email)))[0];
    if (!conta || conta.papel !== "restaurante") throw new Error("Use um e-mail de administrador de restaurante.");
    const [vinculo] = await tx.insert(membros).values({ usuarioId: conta.id, restauranteId })
      .onConflictDoNothing().returning();
    // DECISÃO: repetir o convite no mesmo restaurante reemite a senha de uma conta ainda provisória.
    if (!vinculo) {
      const [reemitida] = await tx.update(usuarios).set({
        senhaHash, senhaTemporariaExpiraEm: new Date(Date.now() + validadeConviteMs),
      }).where(and(eq(usuarios.id, conta.id), eq(usuarios.papel, "restaurante"), eq(usuarios.trocaObrigatoria, true)))
        .returning();
      if (!reemitida) throw new Error("Esse administrador já ativou a senha. O convite não pode redefini-la.");
      await tx.delete(sessoes).where(eq(sessoes.usuarioId, conta.id));
      return { email, senhaTemporaria, reemitido: true };
    }
    // DECISÃO: a plataforma entrega a senha por um canal próprio. Só o hash é armazenado.
    return { email, senhaTemporaria: criado ? senhaTemporaria : undefined };
  });
}
