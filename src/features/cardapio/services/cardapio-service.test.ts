import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { validarLinkAvaliacao } from "../models/avaliacao";
import { temArDisponivel } from "../models/produto";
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
  it("tem dois restaurantes de demonstração com slugs únicos e temas diferentes", async () => {
    const restaurantes = await listarRestaurantes();
    expect(restaurantes).toHaveLength(2);
    expect(new Set(restaurantes.map((r) => r.slug)).size).toBe(2);
    expect(restaurantes[0].tema).not.toEqual(restaurantes[1].tema);
  });

  it("busca restaurante pelo slug", async () => {
    expect((await obterRestaurante("demo"))?.nome).toBe("Restaurante Demonstração");
    expect(await obterRestaurante("nao-existe")).toBeNull();
  });

  it("lista categorias ordenadas e só do restaurante pedido", async () => {
    const categorias = await listarCategorias("demo");
    expect(categorias.map((c) => c.slug)).toEqual(["teste-de-escala", "entradas", "bebidas"]);
    expect(categorias.every((c) => c.restauranteSlug === "demo")).toBe(true);
    expect(await listarCategorias("nao-existe")).toEqual([]);
  });

  it("isola os produtos por restaurante", async () => {
    const produtosDemo = await listarProdutos("demo");
    const produtosAurora = await listarProdutos("bistro-aurora");
    expect(produtosDemo.every((p) => p.restauranteSlug === "demo")).toBe(true);
    expect(produtosAurora.every((p) => p.restauranteSlug === "bistro-aurora")).toBe(true);
    // Produto de um restaurante não abre pela URL de outro.
    expect(await obterProduto("bistro-aurora", "abacate-demonstrativo")).toBeNull();
    expect(await obterProduto("demo", "pudim")).toBeNull();
    expect((await obterProduto("demo", "abacate-demonstrativo"))?.nome).toBe("Abacate (modelo demonstrativo)");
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

  it("links de avaliação cadastrados passam na validação; o segundo restaurante não tem link", async () => {
    const [demo, aurora] = await listarRestaurantes();
    expect(validarLinkAvaliacao(demo.avaliacaoGoogleUrl)).not.toBeNull();
    expect(aurora.avaliacaoGoogleUrl).toBeUndefined();
  });
});
