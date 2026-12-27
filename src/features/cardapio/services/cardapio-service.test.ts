import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { obterBanco } from "@/server/db/cliente";
import { membros, modelos3d, produtos, restaurantes, usuarios } from "@/server/db/schema";
import { RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
import { removerRestauranteExtra, semearRestauranteExtra } from "@/test/semear-restaurante-extra";
import { semearDemo } from "../../../../scripts/db/semear-demo";

import { validarLinkAvaliacao } from "../models/avaliacao";
import { temArDisponivel } from "../models/produto";
import { slugReservado } from "../models/restaurante";
import {
  listarCategorias,
  listarProdutos,
  listarRestaurantes,
  obterProduto,
  obterRestaurante,
} from "./cardapio-service";

/** Pasta public/ do projeto (os testes rodam na raiz do worktree). */
const PASTA_PUBLIC = join(process.cwd(), "public");

describe("cardapio-service", () => {
  it("mantém um admin por restaurante mesmo ao reaplicar a semente", async () => {
    await semearDemo();
    const vinculos = await (await obterBanco()).select({
      slug: restaurantes.slug, email: usuarios.email, papel: membros.papel,
    }).from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
      .innerJoin(restaurantes, eq(restaurantes.id, membros.restauranteId)).orderBy(restaurantes.slug);
    expect(vinculos).toEqual([{ slug: "demo", email: "admin@demo.test", papel: "admin" }]);
  });

  it("a semente cria um único restaurante, o demo, com slug não reservado e chamados ligados", async () => {
    const publicados = await listarRestaurantes();
    expect(publicados.map((r) => r.slug)).toEqual(["demo"]);
    expect(slugReservado("demo")).toBe(false);
    const [demo] = await (await obterBanco()).select().from(restaurantes).where(eq(restaurantes.slug, "demo"));
    expect(demo).toMatchObject({ publicado: true, quantidadeMesas: 12, chamadosHabilitados: true });
  });

  it("slug reservado nunca vira restaurante", async () => {
    expect(await obterRestaurante("painel")).toBeNull();
    expect(await obterRestaurante("prova-ar")).toBeNull();
    await expect(listarCategorias("painel")).resolves.toEqual([]);
    await expect(listarProdutos("prova-ar")).resolves.toEqual([]);
    await expect(obterProduto("painel", "prato")).resolves.toBeNull();
  });

  it("public/modelos só guarda a pasta do restaurante da semente", () => {
    expect(readdirSync(join(PASTA_PUBLIC, "modelos"))).toEqual(["demo"]);
  });

  it("todo modelo aponta para um GLB que existe em public/", async () => {
    for (const restaurante of await listarRestaurantes()) {
      for (const produto of await listarProdutos(restaurante.slug)) {
        if (produto.modelo) expect(existsSync(join(PASTA_PUBLIC, produto.modelo.glbUrl)), produto.modelo.glbUrl).toBe(true);
      }
    }
  });

  it("foto ilustrativa não traz o aviso dentro do SVG: a legenda traduzida da página já diz isso", async () => {
    for (const restaurante of await listarRestaurantes()) {
      for (const produto of await listarProdutos(restaurante.slug)) {
        if (!produto.foto.ilustrativa || !produto.foto.url.endsWith(".svg")) continue;
        const svg = readFileSync(join(PASTA_PUBLIC, produto.foto.url), "utf8");
        expect(svg, produto.foto.url).not.toMatch(/ilustrativa/i);
      }
    }
  });

  it("busca restaurante pelo slug", async () => {
    expect((await obterRestaurante("demo"))?.nome).toBe("Restaurante Demonstração (exemplo)");
    expect(await obterRestaurante("nao-existe")).toBeNull();
  });

  it("lista categorias ordenadas e só do restaurante pedido", async () => {
    const categorias = await listarCategorias("demo");
    expect(categorias.map((c) => c.slug)).toEqual(["teste-de-escala", "entradas", "bebidas"]);
    expect(categorias.every((c) => c.restauranteSlug === "demo")).toBe(true);
    expect(await listarCategorias("nao-existe")).toEqual([]);
  });

  it("isola os produtos por restaurante", async () => {
    // A semente só cria o demo; o segundo restaurante é criado (e apagado) por este teste.
    await semearRestauranteExtra();
    try {
      const produtosDemo = await listarProdutos("demo");
      const produtosExtra = await listarProdutos(RESTAURANTE_EXTRA.slug);
      expect(produtosDemo.every((p) => p.restauranteSlug === "demo")).toBe(true);
      expect(produtosExtra.map((p) => p.slug).sort()).toEqual(["pudim", "risoto-de-cogumelos"]);
      expect(produtosExtra.every((p) => p.restauranteSlug === RESTAURANTE_EXTRA.slug)).toBe(true);
      expect((await listarCategorias(RESTAURANTE_EXTRA.slug)).map((c) => c.slug)).toEqual(["pratos", "sobremesas"]);
      // Produto de um restaurante não abre pela URL de outro.
      expect(await obterProduto(RESTAURANTE_EXTRA.slug, "abacate-demonstrativo")).toBeNull();
      expect(await obterProduto("demo", "pudim")).toBeNull();
      expect((await obterProduto(RESTAURANTE_EXTRA.slug, "pudim"))?.nome).toBe("Pudim de leite");
      expect((await obterProduto("demo", "abacate-demonstrativo"))?.nome).toBe("Abacate (modelo demonstrativo)");
      // Restaurante sem link de avaliação fica sem o campo (o QR some na tela).
      expect((await obterRestaurante(RESTAURANTE_EXTRA.slug))?.avaliacaoGoogleUrl).toBeUndefined();
    } finally {
      await removerRestauranteExtra();
    }
  });

  it("cada restaurante só referencia arquivos da própria pasta /modelos/<slug>/", async () => {
    for (const restaurante of await listarRestaurantes()) {
      const prefixo = `/modelos/${restaurante.slug}/`;
      const urls = [restaurante.logo];
      for (const produto of await listarProdutos(restaurante.slug)) {
        urls.push(produto.foto.url);
        if (produto.modelo) urls.push(produto.modelo.glbUrl, produto.modelo.posterUrl);
        if (produto.modelo?.usdzUrl) urls.push(produto.modelo.usdzUrl);
      }
      for (const url of urls) expect(url.startsWith(prefixo), url).toBe(true);
    }
  });

  it("as imagens (logo e fotos) existem em public/", async () => {
    for (const restaurante of await listarRestaurantes()) {
      const imagens = [restaurante.logo, ...(await listarProdutos(restaurante.slug)).map((p) => p.foto.url)];
      for (const url of imagens) expect(existsSync(join(PASTA_PUBLIC, url)), url).toBe(true);
    }
  });

  it("as imagens SVG são válidas e se identificam como ilustrativas", async () => {
    for (const restaurante of await listarRestaurantes()) {
      const imagens = [restaurante.logo, ...(await listarProdutos(restaurante.slug)).map((p) => p.foto.url)];
      for (const url of imagens) {
        const svg = readFileSync(join(PASTA_PUBLIC, url), "utf8");
        const documento = new DOMParser().parseFromString(svg, "image/svg+xml");
        expect(documento.querySelector("parsererror"), url).toBeNull();
        expect(svg, url).not.toMatch(/<script|on\w+=|href=/i);
        expect(svg, url).toMatch(/ilustrativ|Ilustração/);
      }
    }
  });

  it("todo produto aponta para uma categoria do próprio restaurante", async () => {
    for (const restaurante of await listarRestaurantes()) {
      const slugs = new Set((await listarCategorias(restaurante.slug)).map((c) => c.slug));
      for (const produto of await listarProdutos(restaurante.slug)) expect(slugs.has(produto.categoriaSlug)).toBe(true);
    }
  });

  it("a demo tem o prato de teste de 28 cm e o abacate com crédito, além de produtos só com foto", async () => {
    const prato = await obterProduto("demo", "prato-referencia-28cm");
    expect(prato?.modelo?.glbUrl).toBe("/modelos/demo/prato-teste-28cm.glb");
    expect(prato?.modelo?.dimensoes).toEqual({ larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 });

    const abacate = await obterProduto("demo", "abacate-demonstrativo");
    expect(abacate?.modelo?.glbUrl).toBe("/modelos/demo/abacate.glb");
    expect(abacate?.modelo?.origem).toBe("demonstrativo");
    expect(abacate?.modelo?.credito).toMatch(/Khronos.*CC0/);

    const produtos = await listarProdutos("demo");
    expect(produtos.filter(temArDisponivel)).toHaveLength(2);
    expect(produtos.some((p) => !p.modelo)).toBe(true);
  });

  it("nenhuma escala é declarada validada em aparelho sem teste físico", async () => {
    for (const restaurante of await listarRestaurantes()) {
      for (const produto of await listarProdutos(restaurante.slug)) {
        expect(produto.modelo?.validacaoEscala).not.toBe("validada-aparelho");
      }
    }
  });

  it("o link de avaliação do demo passa na validação", async () => {
    expect(validarLinkAvaliacao((await obterRestaurante("demo"))?.avaliacaoGoogleUrl)).not.toBeNull();
  });

  // Selo "3D aproximado" (selo-aproximado.ts): a marca do banco chega ao produto público.
  it("o produto público traz pratoDaFoto só quando medidas_arquivo tem a marca", async () => {
    await semearDemo();
    const banco = await obterBanco();
    const [linha] = await banco.select({ modelo: modelos3d }).from(modelos3d)
      .innerJoin(produtos, eq(produtos.id, modelos3d.produtoId))
      .innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
      .where(and(eq(produtos.slug, "prato-referencia-28cm"), eq(restaurantes.slug, "demo")));
    const original = linha.modelo.medidasArquivo;
    expect((await obterProduto("demo", "prato-referencia-28cm"))?.modelo).not.toHaveProperty("pratoDaFoto");
    try {
      await banco.update(modelos3d).set({ medidasArquivo: { ...original, pratoDaFoto: true } })
        .where(eq(modelos3d.produtoId, linha.modelo.produtoId));
      expect((await obterProduto("demo", "prato-referencia-28cm"))?.modelo?.pratoDaFoto).toBe(true);
    } finally {
      await banco.update(modelos3d).set({ medidasArquivo: original }).where(eq(modelos3d.produtoId, linha.modelo.produtoId));
    }
  });
});
