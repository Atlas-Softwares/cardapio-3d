// @vitest-environment node

import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { alterarPublicacao, convidarAdmin, criarRestaurante } from "@/features/plataforma/services/acoes-plataforma";
import { entrarNoPainel } from "@/features/admin/services/acoes-sessao";
import { trocarSenhaTemporaria } from "@/features/admin/services/acoes-senha-temporaria";
import { proxy } from "@/proxy";
import { COOKIE_SESSAO, criarSessao, exigirAdminDe, lerSessaoPorToken } from "../auth/sessao";
import { gerarHashSenha, verificarSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { usuarios } from "../db/schema";
import { obterRestaurante } from "./cardapio";
import { listarRestaurantesDaPlataforma } from "./plataforma";

const mocks = vi.hoisted(() => ({
  token: undefined as string | undefined,
  redirect: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => mocks.token ? { value: mocks.token } : undefined,
    set: (_nome: string, valor: string) => { mocks.token = valor; },
  }),
  // O login consulta o IP para o limite de tentativas (limite-login.ts).
  headers: async () => new Headers(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({
  cacheTag: vi.fn(), revalidatePath: mocks.revalidatePath, updateTag: mocks.updateTag,
}));

let plataformaId: string;
let adminId: string;
const senhaPlataforma = "senha-de-teste-plataforma";
const senhaAdmin = "senha-de-teste-administrador";

/** Preenche os campos obrigatórios do cadastro de restaurante. */
function cadastro(slug: string) {
  const dados = new FormData();
  for (const [campo, valor] of Object.entries({
    nome: "Restaurante de teste", slug, primaria: "#112233", secundaria: "#112233", fundo: "#ffffff", texto: "#000000",
  })) dados.set(campo, valor);
  return dados;
}

/** Simula a entrada do painel com as credenciais recebidas. */
function credenciais(email: string, senha: string) {
  const dados = new FormData();
  dados.set("email", email);
  dados.set("senha", senha);
  return dados;
}

/** Monta uma passagem pelo proxy usando o token da sessão em teste. */
function acesso(caminho: string, token = mocks.token) {
  return new NextRequest(`https://cardapio.test${caminho}`, {
    headers: token ? { cookie: `${COOKIE_SESSAO}=${token}` } : undefined,
  });
}

beforeAll(async () => {
  const banco = await obterBanco();
  const [plataforma, admin] = await banco.insert(usuarios).values([
    { email: "plataforma@cardapio.test", nome: "Equipe", papel: "plataforma", senhaHash: await gerarHashSenha(senhaPlataforma) },
    { email: "admin@cardapio.test", nome: "Admin", senhaHash: await gerarHashSenha(senhaAdmin) },
  ]).returning();
  plataformaId = plataforma.id;
  adminId = admin.id;
});
beforeEach(() => { mocks.token = undefined; });
afterAll(fecharBanco);

describe("plataforma white-label", () => {
  it("redireciona pela função da conta e recusa a rota e ações a um admin de restaurante", async () => {
    expect((await proxy(acesso("/plataforma"))).headers.get("location")).toBe("https://cardapio.test/painel/entrar");
    await entrarNoPainel("", credenciais("admin@cardapio.test", senhaAdmin));
    expect(mocks.redirect).toHaveBeenLastCalledWith("/painel");
    expect((await proxy(acesso("/plataforma"))).headers.get("location")).toBe("https://cardapio.test/painel");
    await expect(listarRestaurantesDaPlataforma()).rejects.toThrow("Acesso à plataforma negado");
    await expect(criarRestaurante({}, cadastro("indevido"))).resolves.toEqual({ erro: "Acesso à plataforma negado." });
    await entrarNoPainel("", credenciais("plataforma@cardapio.test", senhaPlataforma));
    expect(mocks.redirect).toHaveBeenLastCalledWith("/plataforma");
    expect((await proxy(acesso("/plataforma"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(acesso("/painel"))).headers.get("location")).toBe("https://cardapio.test/plataforma");
  });

  it("rejeita slugs reservados ou repetidos e alterna a visibilidade pública", async () => {
    await criarSessao(plataformaId);
    for (const slug of ["painel", "prova-ar", "plataforma", "arquivos"]) {
      await expect(criarRestaurante({}, cadastro(slug))).resolves.toEqual({ erro: "Este endereço é reservado." });
    }
    await expect(criarRestaurante({}, cadastro("../casa"))).resolves.toHaveProperty("erro");
    await expect(criarRestaurante({}, cadastro("Casa-Nova"))).resolves.toEqual({ sucesso: "Restaurante criado." });
    await expect(criarRestaurante({}, cadastro("casa-nova"))).resolves.toHaveProperty("erro");
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-nova")!;
    expect(restaurante.publicado).toBe(false);
    await expect(obterRestaurante(restaurante.slug)).resolves.toBeNull();
    await alterarPublicacao(restaurante.id, true);
    expect(mocks.updateTag).toHaveBeenCalledWith("restaurante:casa-nova");
    expect(mocks.updateTag).toHaveBeenCalledWith("restaurantes");
    await expect(obterRestaurante(restaurante.slug)).resolves.toMatchObject({
      nome: "Restaurante de teste", logo: "/marca-restaurante-padrao.svg", tema: { primaria: "#112233" },
    });
    await alterarPublicacao(restaurante.id, false);
    await expect(obterRestaurante(restaurante.slug)).resolves.toBeNull();
  });

  it("entrega a senha uma única vez e bloqueia o painel até a troca", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-convite"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-convite")!;
    const email = "convidado@cardapio.test";
    const dados = new FormData();
    dados.set("email", email);
    const resultado = await convidarAdmin(restaurante.id, dados);
    const temporaria = resultado.convite?.senhaTemporaria;
    expect(temporaria).toMatch(/^[A-Za-z0-9_-]{32}$/);
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toEqual({ erro: "Esse administrador já tem acesso ao restaurante." });
    const [conta] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(conta).toMatchObject({ papel: "restaurante", trocaObrigatoria: true });
    expect(conta.senhaHash).not.toBe(temporaria);
    await entrarNoPainel("", credenciais(email, temporaria!));
    expect(mocks.redirect).toHaveBeenLastCalledWith("/painel/trocar-senha");
    const tokenAntigo = mocks.token;
    expect((await proxy(acesso("/painel"))).headers.get("location")).toBe("https://cardapio.test/painel/trocar-senha");
    expect((await proxy(acesso("/painel/trocar-senha"))).headers.get("x-middleware-next")).toBe("1");
    await expect(exigirAdminDe(restaurante.slug)).rejects.toThrow("Acesso administrativo negado");

    const nova = new FormData();
    nova.set("senha", "uma-senha-definitiva");
    nova.set("confirmacao", "uma-senha-definitiva");
    await trocarSenhaTemporaria("", nova);
    expect(mocks.redirect).toHaveBeenLastCalledWith("/painel");
    await expect(lerSessaoPorToken(tokenAntigo)).resolves.toBeNull();
    await expect(exigirAdminDe(restaurante.slug)).resolves.toMatchObject({ usuarioId: conta.id });
    const [atualizada] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(atualizada.trocaObrigatoria).toBe(false);
    await expect(verificarSenha(temporaria!, atualizada.senhaHash)).resolves.toBe(false);
  });

  it("vincula uma conta existente sem trocar sua senha e recusa contas de plataforma", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-admin-existente"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-admin-existente")!;
    const dados = new FormData();
    dados.set("email", "plataforma@cardapio.test");
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toHaveProperty("erro");
    dados.set("email", "ADMIN@CARDAPIO.TEST");
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toEqual({
      convite: { email: "admin@cardapio.test", senhaTemporaria: undefined },
    });
    const [conta] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.id, adminId));
    await expect(verificarSenha(senhaAdmin, conta.senhaHash)).resolves.toBe(true);
    expect(conta.trocaObrigatoria).toBe(false);
    await criarSessao(adminId);
    await expect(exigirAdminDe(restaurante.slug)).resolves.toMatchObject({ usuarioId: adminId });
  });
});
