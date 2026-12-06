import { describe, expect, it } from "vitest";

import { extrairRotaProduto } from "./rota-produto";

describe("extrairRotaProduto", () => {
  it("reconhece /<restaurante>/<produto>, com ou sem barra final", () => {
    expect(extrairRotaProduto("/demo/abacate-demonstrativo")).toEqual({
      restauranteSlug: "demo",
      produtoSlug: "abacate-demonstrativo",
    });
    expect(extrairRotaProduto("/cantina-da-praca/lasanha/")).toEqual({
      restauranteSlug: "cantina-da-praca",
      produtoSlug: "lasanha",
    });
  });

  it("ignora caminhos com outra quantidade de segmentos", () => {
    expect(extrairRotaProduto("/")).toBeNull();
    expect(extrairRotaProduto("/demo")).toBeNull();
    expect(extrairRotaProduto("/demo/a/b")).toBeNull();
  });

  it("ignora rotas do sistema, arquivos e formatos fora de slug", () => {
    expect(extrairRotaProduto("/painel/entrar")).toBeNull();
    expect(extrairRotaProduto("/plataforma/restaurantes")).toBeNull();
    expect(extrairRotaProduto("/arquivos/abc")).toBeNull();
    expect(extrairRotaProduto("/modelos/logo")).toBeNull();
    expect(extrairRotaProduto("/_next/image")).toBeNull();
    expect(extrairRotaProduto("/demo/logo.svg")).toBeNull();
    expect(extrairRotaProduto("/Demo/Prato")).toBeNull();
  });

  it("deixa passar a prévia do cardápio ao compartilhar (não é prato)", () => {
    expect(extrairRotaProduto("/demo/opengraph-image")).toBeNull();
    expect(extrairRotaProduto("/demo/twitter-image")).toBeNull();
    expect(extrairRotaProduto("/demo/icon")).toBeNull();
    expect(extrairRotaProduto("/demo/opengraph-imagem")).toEqual({ restauranteSlug: "demo", produtoSlug: "opengraph-imagem" });
  });
});
