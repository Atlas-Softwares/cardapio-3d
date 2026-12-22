// @vitest-environment node

import "server-only";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProdutoPainel } from "../../features/admin/models/painel";
import { editarPainel } from "../../features/admin/services/acoes-painel";
import { TEMA_PADRAO, type Restaurante } from "../../features/cardapio/models/restaurante";
import { criarSessao } from "../auth/sessao";
import { gerarHashSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, membros, produtos, restaurantes, usuarios } from "../db/schema";
import { listarCategorias, obterProduto, obterRestaurante } from "./cardapio";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => cookie.valor ? { value: cookie.valor } : undefined,
    set: (_nome: string, valor: string) => { cookie.valor = valor; },
    delete: () => { cookie.valor = undefined; },
  }),
}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), updateTag: vi.fn() }));

const slug = "casa-poliglota";
let admin: string;
let pratoId: string;
let categoriaId: string;

beforeAll(async () => {
  const banco = await obterBanco();
  const [casa] = await banco.insert(restaurantes).values({
    slug, nome: "Casa Poliglota", logoUrl: "/logo.svg", tema: TEMA_PADRAO, publicado: true,
  }).returning();
  const [usuario] = await banco.insert(usuarios).values({
    nome: "Admin", email: "admin@poliglota.test", senhaHash: await gerarHashSenha("Senha de teste"),
  }).returning();
  admin = usuario.id;
  await banco.insert(membros).values({ usuarioId: admin, restauranteId: casa.id });
  const [categoria] = await banco.insert(categorias).values({ restauranteId: casa.id, slug: "bebidas", nome: "Bebidas", publicado: true }).returning();
  categoriaId = categoria.id;
  const [prato] = await banco.insert(produtos).values({
    restauranteId: casa.id, categoriaId, slug: "suco", nome: "Suco", descricao: "Copo de 300 ml.",
    precoCentavos: 990, fotoUrl: "/foto.png", publicado: true, larguraCm: 8, profundidadeCm: 8, alturaCm: 14,
  }).returning();
  pratoId = prato.id;
});
beforeEach(async () => {
  await criarSessao(admin);
});
afterAll(fecharBanco);

/** Identidade atual do restaurante com os idiomas pedidos (undefined = não mexe). */
async function identidadeCom(idiomas: unknown): Promise<Restaurante> {
  const atual = await obterRestaurante(slug);
  return { ...atual!, idiomas: idiomas as Restaurante["idiomas"] };
}

/** Produto como o formulário envia, com as traduções pedidas (undefined = não mexe). */
function produtoCom(traducoes: unknown): Omit<ProdutoPainel, "id" | "modelo"> {
  return {
    restauranteSlug: slug, slug: "suco", categoriaSlug: "bebidas", nome: "Suco", descricao: "Copo de 300 ml.",
    precoCentavos: 990, foto: { url: "/foto.png", descricao: "Suco", ilustrativa: false },
    dimensoes: { larguraCm: 8, profundidadeCm: 8, alturaCm: 14 }, traducoes: traducoes as ProdutoPainel["traducoes"],
  };
}

describe("idiomas do restaurante", () => {
  it("liga inglês e espanhol na ordem fixa; o cardápio e o painel recebem a lista", async () => {
    const resposta = await editarPainel(slug, { tipo: "identidade", valor: await identidadeCom(["es", "en", "es"]) });
    expect(resposta.erro).toBeUndefined();
    expect(resposta.dados?.restaurante.idiomas).toEqual(["en", "es"]);
    expect((await obterRestaurante(slug))?.idiomas).toEqual(["en", "es"]);
  });

  it("salvar sem a lista mantém os idiomas; idioma desconhecido é recusado", async () => {
    await editarPainel(slug, { tipo: "identidade", valor: await identidadeCom(undefined) });
    expect((await obterRestaurante(slug))?.idiomas).toEqual(["en", "es"]);
    const recusada = await editarPainel(slug, { tipo: "identidade", valor: await identidadeCom(["fr"]) });
    expect(recusada.erro).toBe("Idioma inválido.");
    expect((await obterRestaurante(slug))?.idiomas).toEqual(["en", "es"]);
  });

  it("desligar tudo deixa o cardápio só em português", async () => {
    await editarPainel(slug, { tipo: "identidade", valor: await identidadeCom([]) });
    expect((await obterRestaurante(slug))?.idiomas).toEqual([]);
  });
});

describe("traduções de categoria", () => {
  it("grava o nome traduzido limpo e o entrega ao cardápio e ao painel", async () => {
    const resposta = await editarPainel(slug, {
      tipo: "categoria", id: categoriaId, nome: "Bebidas", traducoes: { en: { nome: "  Drinks " }, es: { nome: "" } },
    });
    expect(resposta.erro).toBeUndefined();
    expect(resposta.dados?.categorias.find(({ id }) => id === categoriaId)?.traducoes).toEqual({ en: { nome: "Drinks" } });
    expect((await listarCategorias(slug))[0].traducoes).toEqual({ en: { nome: "Drinks" } });
  });

  it("editar sem traduções mantém as gravadas", async () => {
    await editarPainel(slug, { tipo: "categoria", id: categoriaId, nome: "Bebidas geladas" });
    expect((await listarCategorias(slug))[0]).toMatchObject({ nome: "Bebidas geladas", traducoes: { en: { nome: "Drinks" } } });
  });

  it("recusa descrição em categoria e nome acima de 80 caracteres", async () => {
    const comDescricao = await editarPainel(slug, { tipo: "categoria", id: categoriaId, nome: "Bebidas", traducoes: { en: { descricao: "Cold" } } });
    expect(comDescricao.erro).toBe("Este item não tem descrição para traduzir.");
    const longa = await editarPainel(slug, { tipo: "categoria", id: categoriaId, nome: "Bebidas", traducoes: { es: { nome: "x".repeat(81) } } });
    expect(longa.erro).toBe("A tradução passou de 80 caracteres.");
  });
});

describe("traduções de produto", () => {
  it("grava nome e descrição traduzidos e o cardápio público os recebe", async () => {
    const resposta = await editarPainel(slug, {
      tipo: "produto", id: pratoId,
      valor: produtoCom({ en: { nome: "Orange juice", descricao: "300 ml glass." }, es: { nome: "Jugo" } }),
    });
    expect(resposta.erro).toBeUndefined();
    expect(resposta.dados?.produtos.find(({ id }) => id === pratoId)?.traducoes)
      .toEqual({ en: { nome: "Orange juice", descricao: "300 ml glass." }, es: { nome: "Jugo" } });
    expect((await obterProduto(slug, "suco"))?.traducoes?.es).toEqual({ nome: "Jugo" });
  });

  it("editar sem traduções mantém as gravadas; traduções vazias apagam", async () => {
    await editarPainel(slug, { tipo: "produto", id: pratoId, valor: produtoCom(undefined) });
    expect((await obterProduto(slug, "suco"))?.traducoes?.en?.nome).toBe("Orange juice");
    await editarPainel(slug, { tipo: "produto", id: pratoId, valor: produtoCom({ en: { nome: " " }, es: {} }) });
    expect((await obterProduto(slug, "suco"))?.traducoes).toEqual({});
  });

  it("recusa idioma fora de en/es e descrição acima de 1000 caracteres", async () => {
    const portugues = await editarPainel(slug, { tipo: "produto", id: pratoId, valor: produtoCom({ pt: { nome: "Suco" } }) });
    expect(portugues.erro).toBe("Idioma de tradução inválido.");
    const longa = await editarPainel(slug, { tipo: "produto", id: pratoId, valor: produtoCom({ en: { descricao: "x".repeat(1001) } }) });
    expect(longa.erro).toBe("A tradução passou de 1000 caracteres.");
  });
});
