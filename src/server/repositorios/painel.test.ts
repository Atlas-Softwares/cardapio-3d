// @vitest-environment node

import "server-only";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/arquivos/[...chave]/route";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { interpretarChave } from "../armazenamento/local";
import { arquivoPublicado } from "../armazenamento/publicacao";
import { entrar } from "../auth/login";
import { criarSessao, encerrarSessao, lerSessao } from "../auth/sessao";
import { gerarHashSenha, verificarSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, membros, modelos3d, produtos, restaurantes, sessoes, usuarios } from "../db/schema";
import { listarCategorias, listarProdutos, listarRestaurantes, obterProduto, obterRestaurante } from "./cardapio";
import { confirmarEscalaNoAparelho, definirAr, lerPainel, salvarCategoria, salvarIdentidade, salvarModelo, salvarProduto } from "./painel";

const cookie = vi.hoisted(() => ({
  valor: undefined as string | undefined,
  set: vi.fn((_nome: string, valor: string) => { cookie.valor = valor; }),
  delete: vi.fn(() => { cookie.valor = undefined; }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => cookie.valor ? { value: cookie.valor } : undefined,
    set: cookie.set,
    delete: cookie.delete,
  }),
}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), updateTag: vi.fn() }));

const disco = vi.hoisted(() => ({ raiz: "" }));
vi.mock("../armazenamento/local", async (carregarOriginal) => {
  const original = await carregarOriginal<typeof import("../armazenamento/local")>();
  disco.raiz = await mkdtemp(resolve(".arquivos-teste-"));
  return { ...original, armazenamento: original.criarArmazenamentoLocal(disco.raiz) };
});

const identidade = { nome: "Casa A", logoUrl: "/logo.svg", tema: TEMA_PADRAO, publicado: true, avaliacaoGoogleUrl: null };
const senha = "Senha de teste";
let adminA: string;
let restauranteA: string;
let categoriaA: string;
let categoriaB: string;
let produtoA: string;

/** Popula o PGlite em memória com um admin e dois restaurantes. */
beforeAll(async () => {
  const banco = await obterBanco();
  const [a, b] = await banco.insert(restaurantes).values([
    { ...identidade, slug: "casa-a" },
    { ...identidade, slug: "casa-b", publicado: false },
  ]).returning();
  restauranteA = a.id;
  const [admin] = await banco.insert(usuarios).values({
    nome: "Admin A", email: "admin@casa-a.test", senhaHash: await gerarHashSenha(senha),
  }).returning();
  adminA = admin.id;
  await banco.insert(membros).values({ usuarioId: admin.id, restauranteId: a.id });
  const [catA, catB, oculta] = await banco.insert(categorias).values([
    { restauranteId: a.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: b.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: a.id, slug: "oculta", nome: "Oculta" },
  ]).returning();
  categoriaA = catA.id;
  categoriaB = catB.id;
  const base = { restauranteId: a.id, categoriaId: catA.id, nome: "Prato", descricao: "", precoCentavos: 100, fotoUrl: "/foto.png" };
  const [prato] = await banco.insert(produtos).values([
    { ...base, slug: "prato", publicado: true, larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    { ...base, slug: "rascunho" },
    { ...base, categoriaId: oculta.id, slug: "categoria-oculta", publicado: true },
    { ...base, restauranteId: b.id, categoriaId: catB.id, slug: "prato", publicado: true },
  ]).returning();
  produtoA = prato.id;
});

beforeEach(() => { cookie.valor = undefined; });
afterAll(async () => {
  await fecharBanco();
  if (disco.raiz) await rm(disco.raiz, { recursive: true, force: true });
});

describe("sessão e senha", () => {
  it("usa salt novo, rejeita senha errada e compara o hash correto", async () => {
    const hash = await gerarHashSenha(senha);
    expect(await gerarHashSenha(senha)).not.toBe(hash);
    await expect(verificarSenha(senha, hash)).resolves.toBe(true);
    await expect(verificarSenha("errada", hash)).resolves.toBe(false);
    await expect(verificarSenha(senha, "inválido")).resolves.toBe(false);
  });

  it("configura o cookie, armazena apenas hash e revoga a sessão no logout", async () => {
    await entrar(" Admin@CASA-A.Test ", senha);
    const token = cookie.valor;
    expect(token).toBeTruthy();
    expect(cookie.set).toHaveBeenCalledWith("cardapio_sessao", token, expect.objectContaining({
      httpOnly: true, sameSite: "lax", maxAge: 604800, path: "/",
    }));
    const sessao = await lerSessao();
    expect(sessao?.usuarioId).toBe(adminA);
    const linhas = await (await obterBanco()).select().from(sessoes).where(eq(sessoes.usuarioId, adminA));
    expect(linhas.some((linha) => linha.tokenHash === token)).toBe(false);
    await encerrarSessao();
    cookie.valor = token;
    await expect(lerSessao()).resolves.toBeNull();
  });

  it("recusa uma sessão expirada mesmo com o cookie presente", async () => {
    await criarSessao(adminA);
    await (await obterBanco()).update(sessoes).set({ expiraEm: new Date(0) }).where(eq(sessoes.usuarioId, adminA));
    expect(cookie.valor).toBeTruthy();
    await expect(lerSessao()).resolves.toBeNull();
  });

  it("limita a sexta tentativa de login por e-mail", async () => {
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      await expect(entrar("inexistente@casa-a.test", senha)).rejects.toThrow(/credenciais/i);
    }
    await expect(entrar("inexistente@casa-a.test", senha)).rejects.toThrow(/limite/i);
  });
});

describe("painel", () => {
  it("isola leitura, escrita por slug e escrita por identificador", async () => {
    await expect(lerPainel("casa-a")).rejects.toThrow(/acesso/i);
    await criarSessao(adminA);
    await expect(lerPainel("casa-a")).resolves.toMatchObject({ identidade: { id: restauranteA } });
    await expect(lerPainel("casa-b")).rejects.toThrow(/acesso/i);
    await expect(salvarCategoria("casa-b", { slug: "nova", nome: "Nova" })).rejects.toThrow(/acesso/i);
    await expect(salvarCategoria("casa-a", { slug: "nova", nome: "Nova" }, categoriaB)).rejects.toThrow(/categoria/i);
    await expect(salvarProduto("casa-a", {
      categoriaId: categoriaB, slug: "novo", nome: "Novo", descricao: "", precoCentavos: 100, fotoUrl: "/foto.png",
    })).rejects.toThrow(/categoria/i);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("aceita apenas HTTPS em domínio permitido no link de avaliação", async () => {
    await criarSessao(adminA);
    for (const link of ["http://g.page/r/1/review", "https://example.invalid/review"]) {
      await expect(salvarIdentidade("casa-a", { ...identidade, avaliacaoGoogleUrl: link })).rejects.toThrow(/HTTPS/);
    }
    const link = "https://g.page/r/1/review";
    await salvarIdentidade("casa-a", { ...identidade, avaliacaoGoogleUrl: link });
    await expect(obterRestaurante("casa-a")).resolves.toMatchObject({ avaliacaoGoogleUrl: link });
    expect(updateTag).toHaveBeenCalledWith("restaurante:casa-a");
    expect(updateTag).toHaveBeenCalledWith("restaurantes");
  });

  it("exige GLB utilizável para AR e registra validação física explícita", async () => {
    await criarSessao(adminA);
    await expect(definirAr("casa-a", produtoA, true)).rejects.toThrow(/modelo utilizável/);
    const bytes = Uint8Array.from(await readFile("public/modelos/demo/prato-teste-28cm.glb"));
    const entrada = { glb: new File([bytes], "modelo.glb"), arHabilitado: true, origem: "modelagem" as const, posterUrl: "/foto.png" };
    await salvarModelo("casa-a", produtoA, entrada);
    const publico = await obterProduto("casa-a", "prato");
    expect(publico?.modelo).toMatchObject({ validacaoEscala: "validada-arquivo", arHabilitado: true });
    const chave = publico!.modelo!.glbUrl.replace("/arquivos/", "");
    expect(interpretarChave(chave)).toEqual({ restauranteId: restauranteA, produtoId: produtoA, extensao: "glb" });
    await expect(arquivoPublicado(chave)).resolves.toBeTruthy();
    const requisicao = new Request(`https://cardapio.test/arquivos/${chave}`);
    const contexto = { params: Promise.resolve({ chave: chave.split("/") }) };
    const resposta = await GET(requisicao, contexto);
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("Content-Type")).toBe("model/gltf-binary");
    expect(resposta.headers.get("Cache-Control")).toContain("immutable");
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(bytes);

    await confirmarEscalaNoAparelho("casa-a", produtoA);
    const banco = await obterBanco();
    const [modelo] = await banco.select().from(modelos3d).where(eq(modelos3d.produtoId, produtoA));
    expect(modelo).toMatchObject({ validacaoEscala: "validada-aparelho", validadoAparelhoPor: adminA, validadoAparelhoEm: expect.any(Date) });

    const produto = { categoriaId: categoriaA, slug: "prato", nome: "Prato", descricao: "", precoCentavos: 100, fotoUrl: "/foto.png" };
    await salvarProduto("casa-a", { ...produto, dimensoes: { larguraCm: 40, profundidadeCm: 28, alturaCm: 2.5 } }, produtoA);
    await expect(definirAr("casa-a", produtoA, true)).rejects.toThrow(/modelo utilizável/);
    await expect(salvarModelo("casa-a", produtoA, entrada)).rejects.toThrow(/escala conferida/);
    await expect(obterProduto("casa-a", "prato")).resolves.toMatchObject({ modelo: { validacaoEscala: "reprovada", arHabilitado: false } });

    await salvarProduto("casa-a", { ...produto, publicado: false }, produtoA);
    await expect(arquivoPublicado(chave)).resolves.toBeNull();
    expect((await GET(requisicao, contexto)).status).toBe(404);
    await salvarProduto("casa-a", { ...produto, publicado: true }, produtoA);
  });
});

describe("cardápio público", () => {
  it("expõe apenas os dados publicados de cada restaurante", async () => {
    expect((await listarRestaurantes()).map((r) => r.slug)).toEqual(["casa-a"]);
    await expect(obterRestaurante("casa-b")).resolves.toBeNull();
    expect((await listarCategorias("casa-a")).map((c) => c.id)).toEqual([categoriaA]);
    await expect(listarCategorias("casa-b")).resolves.toEqual([]);
    expect((await listarProdutos("casa-a")).map((p) => p.slug)).toEqual(["prato"]);
    await expect(obterProduto("casa-a", "rascunho")).resolves.toBeNull();
    await expect(obterProduto("casa-a", "categoria-oculta")).resolves.toBeNull();
    await expect(obterProduto("casa-b", "prato")).resolves.toBeNull();
  });
});
