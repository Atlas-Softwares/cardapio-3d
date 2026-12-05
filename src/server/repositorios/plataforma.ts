import "server-only";

import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { validarSlugRestaurante, lerTemaInicial, type RestaurantePlataforma } from "@/features/plataforma/models/plataforma";
import { lerSessao } from "../auth/sessao";
import { gerarHashSenha } from "../auth/senha";
import { obterBanco } from "../db/cliente";
import { membros, restaurantes, usuarios } from "../db/schema";

/** Exige uma sessão com o papel global de plataforma. */
async function exigirPlataforma() {
  const sessao = await lerSessao();
  if (sessao?.papel !== "plataforma") throw new Error("Acesso à plataforma negado.");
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
  const [atualizado] = await (await obterBanco()).update(restaurantes).set({ publicado })
    .where(eq(restaurantes.id, id)).returning();
  if (!atualizado) throw new Error("Restaurante indisponível.");
  return atualizado.slug;
}

/** Cria uma conta provisória ou vincula uma conta existente sem redefinir a senha. */
export async function convidarAdminDaPlataforma(restauranteId: string, entrada: string) {
  await exigirPlataforma();
  const email = entrada.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) throw new Error("Informe um e-mail válido.");

  const banco = await obterBanco();
  const senhaTemporaria = randomBytes(24).toString("base64url");
  const senhaHash = await gerarHashSenha(senhaTemporaria);
  return banco.transaction(async (tx) => {
    const [restaurante] = await tx.select({ id: restaurantes.id }).from(restaurantes).where(eq(restaurantes.id, restauranteId));
    if (!restaurante) throw new Error("Restaurante indisponível.");
    const [criado] = await tx.insert(usuarios).values({
      email, nome: email, senhaHash, papel: "restaurante", trocaObrigatoria: true,
    }).onConflictDoNothing({ target: usuarios.email }).returning();
    const conta = criado ?? (await tx.select({ id: usuarios.id, papel: usuarios.papel }).from(usuarios)
      .where(eq(usuarios.email, email)))[0];
    if (!conta || conta.papel !== "restaurante") throw new Error("Use um e-mail de administrador de restaurante.");
    const [vinculo] = await tx.insert(membros).values({ usuarioId: conta.id, restauranteId })
      .onConflictDoNothing().returning();
    if (!vinculo) throw new Error("Esse administrador já tem acesso ao restaurante.");
    // DECISÃO: a plataforma entrega a senha por um canal próprio. Só o hash é armazenado.
    return { email, senhaTemporaria: criado ? senhaTemporaria : undefined };
  });
}
