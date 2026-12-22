// @vitest-environment node

import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { alterarPublicacao, convidarAdmin, criarRestaurante } from "@/features/plataforma/services/acoes-plataforma";
import { entrarNoPainel } from "@/features/admin/services/acoes-sessao";
import { trocarSenhaTemporaria } from "@/features/admin/services/acoes-senha-temporaria";
import { editarPainel } from "@/features/admin/services/acoes-painel";
import { proxy } from "@/proxy";
import { COOKIE_SESSAO, criarSessao, exigirAdminDe, lerSessaoPorToken } from "../auth/sessao";
import * as sessoesAuth from "../auth/sessao";
import { gerarHashSenha, verificarSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { membros, tentativasLogin, usuarios } from "../db/schema";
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
beforeEach(async () => {
  mocks.token = undefined;
  await (await obterBanco()).delete(tentativasLogin).where(eq(tentativasLogin.chave, `convite:${plataformaId}`));
});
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
    await expect(alterarPublicacao("id-inválido", true)).resolves.toEqual({ erro: "Restaurante indisponível." });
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

  it("protege publicação e convite e impede a plataforma de editar o painel mesmo com vínculo", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-permissoes"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-permissoes")!;
    await (await obterBanco()).insert(membros).values({ usuarioId: plataformaId, restauranteId: restaurante.id });
    for (const caminho of ["/painel/qr-mesas", "/painel/trocar-senha"]) {
      expect((await proxy(acesso(caminho))).headers.get("location")).toBe("https://cardapio.test/plataforma");
    }
    await expect(exigirAdminDe(restaurante.slug)).rejects.toThrow("Acesso administrativo negado.");
    await expect(editarPainel(restaurante.slug, { tipo: "categoria", nome: "Bebidas" }))
      .resolves.toEqual({ erro: "Acesso administrativo negado." });
    await criarSessao(adminId);
    await expect(alterarPublicacao(restaurante.id, true)).resolves.toEqual({ erro: "Acesso à plataforma negado." });
    const dados = new FormData();
    for (const email of ["admin@cardapio.test", "nova-conta@cardapio.test"]) {
      dados.set("email", email);
      await expect(convidarAdmin(restaurante.id, dados)).resolves.toEqual({ erro: "Acesso à plataforma negado." });
    }
  });

  it("entrega a senha uma única vez e bloqueia o painel até a troca", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-convite"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-convite")!;
    const email = "convidado@cardapio.test";
    const dados = new FormData();
    dados.set("email", email);
    const antes = Date.now();
    const resultado = await convidarAdmin(restaurante.id, dados);
    const temporaria = resultado.convite?.senhaTemporaria;
    expect(temporaria).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const [conta] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(conta).toMatchObject({ papel: "restaurante", trocaObrigatoria: true });
    expect(conta.senhaTemporariaExpiraEm!.getTime()).toBeGreaterThanOrEqual(antes + 72 * 60 * 60 * 1000);
    expect(conta.senhaTemporariaExpiraEm!.getTime()).toBeLessThanOrEqual(Date.now() + 72 * 60 * 60 * 1000);
    expect(conta.senhaHash).not.toBe(temporaria);
    await entrarNoPainel("", credenciais(email, temporaria!));
    expect(mocks.redirect).toHaveBeenLastCalledWith("/painel/trocar-senha");
    const tokenAntigo = mocks.token;
    mocks.token = undefined;
    await entrarNoPainel("", credenciais(email, temporaria!));
    const outroTokenAntigo = mocks.token;
    expect(outroTokenAntigo).toBeDefined();
    expect(outroTokenAntigo).not.toBe(tokenAntigo);
    expect((await proxy(acesso("/painel"))).headers.get("location")).toBe("https://cardapio.test/painel/trocar-senha");
    expect((await proxy(acesso("/painel/trocar-senha"))).headers.get("x-middleware-next")).toBe("1");
    await expect(exigirAdminDe(restaurante.slug)).rejects.toThrow("Acesso administrativo negado");

    const nova = new FormData();
    nova.set("senha", "uma-senha-definitiva");
    nova.set("confirmacao", "uma-senha-definitiva");
    await trocarSenhaTemporaria("", nova);
    expect(mocks.redirect).toHaveBeenLastCalledWith("/painel");
    await expect(lerSessaoPorToken(tokenAntigo)).resolves.toBeNull();
    await expect(lerSessaoPorToken(outroTokenAntigo)).resolves.toBeNull();
    await expect(criarSessao(conta.id, conta.senhaHash)).rejects.toThrow("Credenciais inválidas.");
    await expect(exigirAdminDe(restaurante.slug)).resolves.toMatchObject({ usuarioId: conta.id });
    const [atualizada] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(atualizada.trocaObrigatoria).toBe(false);
    expect(atualizada.senhaTemporariaExpiraEm).toBeNull();
    await expect(verificarSenha(temporaria!, atualizada.senhaHash)).resolves.toBe(false);
    const tokenDefinitivo = mocks.token;
    mocks.token = undefined;
    await criarSessao(plataformaId);
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toEqual({
      erro: "Esse administrador já ativou a senha. O convite não pode redefini-la.",
    });
    await expect(lerSessaoPorToken(tokenDefinitivo)).resolves.toMatchObject({ trocaObrigatoria: false });
    const [preservada] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(preservada.senhaHash).toBe(atualizada.senhaHash);
  });

  it.each(["vigente", "vencida"])("reemite senha provisória %s e revoga todas as sessões antigas", async (estado) => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro(`casa-reemissao-${estado}`));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === `casa-reemissao-${estado}`)!;
    const email = `reemissao-${estado}@cardapio.test`;
    const dados = new FormData();
    dados.set("email", email);
    const original = (await convidarAdmin(restaurante.id, dados)).convite!.senhaTemporaria!;
    const banco = await obterBanco();
    const [conta] = await banco.select().from(usuarios).where(eq(usuarios.email, email));

    await entrarNoPainel("", credenciais(email, original));
    const primeiroToken = mocks.token;
    mocks.token = undefined;
    await entrarNoPainel("", credenciais(email, original));
    const segundoToken = mocks.token;
    expect(primeiroToken).toBeDefined();
    expect(segundoToken).toBeDefined();
    expect(segundoToken).not.toBe(primeiroToken);

    const prazoAnterior = new Date(Date.now() + (estado === "vencida" ? -60_000 : 60_000));
    await banco.update(usuarios).set({ senhaTemporariaExpiraEm: prazoAnterior }).where(eq(usuarios.id, conta.id));
    mocks.token = undefined;
    await criarSessao(plataformaId);
    const antes = Date.now();
    dados.set("email", ` ${email.toUpperCase()} `);
    const { convite } = await convidarAdmin(restaurante.id, dados);
    expect(convite).toMatchObject({ email, reemitido: true, senhaTemporaria: expect.stringMatching(/^[A-Za-z0-9_-]{32}$/) });
    const novaSenha = convite!.senhaTemporaria!;
    expect(novaSenha).not.toBe(original);
    const [reemitida] = await banco.select().from(usuarios).where(eq(usuarios.id, conta.id));
    expect(reemitida.trocaObrigatoria).toBe(true);
    expect(reemitida.senhaTemporariaExpiraEm!.getTime()).toBeGreaterThanOrEqual(antes + 72 * 60 * 60 * 1000);
    expect(reemitida.senhaTemporariaExpiraEm!.getTime()).toBeLessThanOrEqual(Date.now() + 72 * 60 * 60 * 1000);
    await expect(lerSessaoPorToken(primeiroToken)).resolves.toBeNull();
    await expect(lerSessaoPorToken(segundoToken)).resolves.toBeNull();
    await expect(criarSessao(conta.id, conta.senhaHash)).rejects.toThrow("Credenciais inválidas.");
    await expect(entrarNoPainel("", credenciais(email, original))).resolves.toBe("E-mail ou senha inválidos.");
    await entrarNoPainel("", credenciais(email, novaSenha));
    await expect(lerSessaoPorToken(mocks.token)).resolves.toMatchObject({ usuarioId: conta.id, trocaObrigatoria: true });
  });

  it("bloqueia a troca iniciada com uma sessão revogada durante a reemissão", async () => {
    await criarSessao(plataformaId);
    const tokenPlataforma = mocks.token;
    await criarRestaurante({}, cadastro("casa-troca-concorrente"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-troca-concorrente")!;
    const email = "troca-concorrente@cardapio.test";
    const dados = new FormData();
    dados.set("email", email);
    const original = (await convidarAdmin(restaurante.id, dados)).convite!.senhaTemporaria!;
    mocks.token = undefined;
    await entrarNoPainel("", credenciais(email, original));
    const tokenProvisorio = mocks.token;
    const lerSessaoOriginal = sessoesAuth.lerSessao;
    const leitura = vi.spyOn(sessoesAuth, "lerSessao").mockImplementationOnce(async (aceitarProvisoria) => {
      const sessao = await lerSessaoOriginal(aceitarProvisoria);
      expect(sessao?.trocaObrigatoria).toBe(true);
      mocks.token = tokenPlataforma;
      const resultado = await convidarAdmin(restaurante.id, dados);
      expect(resultado.convite?.reemitido).toBe(true);
      mocks.token = tokenProvisorio;
      return sessao;
    });
    try {
      const nova = new FormData();
      nova.set("senha", "uma-senha-definitiva");
      nova.set("confirmacao", "uma-senha-definitiva");
      await expect(trocarSenhaTemporaria("", nova)).resolves.toBe("Acesse com a senha temporária antes de continuar.");
    } finally {
      leitura.mockRestore();
    }
    const [conta] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, email));
    expect(conta.trocaObrigatoria).toBe(true);
  });

  it("rejeita login, sessão anterior e troca após o vencimento do convite", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-expiracao"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-expiracao")!;
    const email = "provisorio@cardapio.test";
    const dados = new FormData();
    dados.set("email", email);
    const { convite } = await convidarAdmin(restaurante.id, dados);
    const login = credenciais(email, convite!.senhaTemporaria!);
    await entrarNoPainel("", login);
    const token = mocks.token;
    await expect(lerSessaoPorToken(token)).resolves.toMatchObject({ trocaObrigatoria: true });
    await (await obterBanco()).update(usuarios).set({ senhaTemporariaExpiraEm: new Date(0) }).where(eq(usuarios.email, email));
    await expect(lerSessaoPorToken(token)).resolves.toBeNull();
    await expect(entrarNoPainel("", login)).resolves.toBe("E-mail ou senha inválidos.");
    const nova = new FormData();
    nova.set("senha", "uma-senha-definitiva");
    nova.set("confirmacao", "uma-senha-definitiva");
    await expect(trocarSenhaTemporaria("", nova)).resolves.toBe("Acesse com a senha temporária antes de continuar.");
  });

  it("limita convites simultâneos por operador e reabre a janela após um minuto", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-limite"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-limite")!;
    const resultados = await Promise.all(Array.from({ length: 6 }, (_, indice) => {
      const dados = new FormData();
      dados.set("email", `limite-${indice}@cardapio.test`);
      return convidarAdmin(restaurante.id, dados);
    }));
    expect(resultados.filter(({ convite }) => convite)).toHaveLength(5);
    expect(resultados.filter(({ erro }) => erro)).toEqual([{ erro: "Limite de convites atingido. Tente novamente mais tarde." }]);
    const dados = new FormData();
    dados.set("email", resultados.find(({ convite }) => convite)!.convite!.email);
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toEqual({
      erro: "Limite de convites atingido. Tente novamente mais tarde.",
    });
    await (await obterBanco()).update(tentativasLogin).set({ expiraEm: new Date(0) })
      .where(eq(tentativasLogin.chave, `convite:${plataformaId}`));
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toMatchObject({ convite: { reemitido: true } });
  });

  it("vincula uma conta existente sem trocar sua senha e recusa contas de plataforma", async () => {
    await criarSessao(plataformaId);
    await criarRestaurante({}, cadastro("casa-admin-existente"));
    const restaurante = (await listarRestaurantesDaPlataforma()).find(({ slug }) => slug === "casa-admin-existente")!;
    const dados = new FormData();
    dados.set("email", "plataforma@cardapio.test");
    await expect(convidarAdmin(restaurante.id, dados)).resolves.toHaveProperty("erro");
    dados.set("email", " ADMIN@CARDAPIO.TEST ");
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
