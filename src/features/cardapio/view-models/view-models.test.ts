import { describe, expect, it } from "vitest";

import type { Categoria } from "../models/categoria";
import type { Produto } from "../models/produto";
import type { Restaurante } from "../models/restaurante";
import { CATEGORIAS_EXTRA, PRODUTOS_EXTRA, RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO, RESTAURANTES_DEMO } from "../services/dados-demo";
import { estiloDoTema, montarCabecalho } from "./cabecalho-view-model";
import { contarProdutos, filtrarCardapio, montarCardapio, normalizarBusca } from "./cardapio-view-model";
import { montarListaRestaurantes } from "./lista-restaurantes-view-model";
import { montarDetalheProduto } from "./produto-view-model";

/** Restaurante de teste com link válido. */
const restaurante: Restaurante = {
  slug: "r",
  nome: "Restaurante R",
  logo: "/modelos/r/logo.svg",
  tema: { primaria: "#000000", secundaria: "#ffffff", fundo: "#ffffff", texto: "#000000" },
  avaliacaoGoogleUrl: "https://g.page/r/abc/review",
};

/** Busca um produto da demo pelo slug (falha o teste se não existir). */
function produtoDemo(slug: string): Produto {
  const produto = PRODUTOS_DEMO.find((p) => p.slug === slug);
  if (!produto) throw new Error(`produto ${slug} não existe`);
  return produto;
}

/** Troca o espaço não separável do Intl por espaço comum. */
function normalizar(texto: string): string {
  return texto.replace(/ /g, " ");
}

describe("montarCabecalho", () => {
  it("inclui o QR quando há link válido e SVG", () => {
    expect(montarCabecalho(restaurante, "<svg/>")).toEqual({
      nome: "Restaurante R",
      logo: "/modelos/r/logo.svg",
      hrefCardapio: "/r",
      avaliacao: { url: "https://g.page/r/abc/review", qrSvg: "<svg/>" },
    });
  });

  it("omite o QR sem SVG, sem link ou com link inválido", () => {
    expect(montarCabecalho(restaurante, null).avaliacao).toBeNull();
    expect(montarCabecalho({ ...restaurante, avaliacaoGoogleUrl: undefined }, "<svg/>").avaliacao).toBeNull();
    expect(montarCabecalho({ ...restaurante, avaliacaoGoogleUrl: "http://g.page/x" }, "<svg/>").avaliacao).toBeNull();
  });

  it("gera o estilo com as variáveis do tema", () => {
    expect(estiloDoTema(restaurante)).toMatchObject({
      "--marca-primaria": "#000000",
      "--marca-sobre-primaria": "#ffffff",
    });
  });
});

describe("montarCardapio", () => {
  it("agrupa a demo por categoria, na ordem, com selo 3D onde há modelo utilizável", () => {
    const secoes = montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO);
    expect(secoes.map((s) => s.slug)).toEqual(["teste-de-escala", "entradas", "bebidas"]);
    expect(secoes[0].ancora).toBe("categoria-teste-de-escala");

    const entradas = secoes[1].produtos;
    expect(entradas.map((p) => [p.nome, p.tem3d])).toEqual([
      ["Abacate (modelo demonstrativo)", true],
      ["Pão de queijo (porção)", false],
    ]);
    expect(entradas[0].href).toBe("/demo/abacate-demonstrativo");
    expect(entradas[0].descricao).not.toBe("");
    expect(normalizar(entradas[0].preco)).toBe("R$ 12,90");
  });

  it("não mistura restaurantes e omite categorias vazias", () => {
    const categorias: Categoria[] = [
      ...CATEGORIAS_DEMO, ...CATEGORIAS_EXTRA,
      { id: "vazia", restauranteSlug: RESTAURANTE_EXTRA.slug, slug: "vazia", nome: "Vazia", ordem: 0 },
    ];
    const secoes = montarCardapio(RESTAURANTE_EXTRA.slug, categorias, [...PRODUTOS_DEMO, ...PRODUTOS_EXTRA]);
    expect(secoes.map((s) => s.slug)).toEqual(["pratos", "sobremesas"]);
    const ids = secoes.flatMap((s) => s.produtos.map((p) => p.id));
    expect(ids).toEqual(["extra-risoto", "extra-pudim"]);
  });
});

describe("montarDetalheProduto", () => {
  it("produto com modelo traz medidas, situação da escala e link de volta à categoria", () => {
    const detalhe = montarDetalheProduto("demo", produtoDemo("prato-referencia-28cm"));
    expect(detalhe.hrefVoltar).toBe("/demo#produto-prato-referencia-28cm");
    expect(detalhe.modelo?.resumoMedidas).toBe("28 × 28 × 2,5 cm");
    expect(detalhe.modelo?.medidas).toEqual([
      { chave: "largura", rotulo: "Largura", valor: "28 cm" },
      { chave: "profundidade", rotulo: "Profundidade", valor: "28 cm" },
      { chave: "altura", rotulo: "Altura", valor: "2,5 cm" },
    ]);
    expect(detalhe.modelo?.situacaoEscala).toBe("Escala conferida no arquivo 3D");
    expect(detalhe.modelo?.arDisponivel).toBe(true);
    expect(detalhe.modelo?.demonstrativo).toBe(false);
  });

  it("modelo demonstrativo é sinalizado e traz o crédito", () => {
    const detalhe = montarDetalheProduto("demo", produtoDemo("abacate-demonstrativo"));
    expect(detalhe.modelo?.demonstrativo).toBe(true);
    expect(detalhe.modelo?.credito).toMatch(/CC0/);
  });

  it("produto sem modelo, ou com modelo reprovado, fica só com a foto", () => {
    expect(montarDetalheProduto("demo", produtoDemo("pao-de-queijo")).modelo).toBeNull();
    const prato = produtoDemo("prato-referencia-28cm");
    const reprovado = { ...prato, modelo: { ...prato.modelo!, validacaoEscala: "reprovada" as const } };
    expect(montarDetalheProduto("demo", reprovado).modelo).toBeNull();
  });

  it("modelo com AR desligado continua em 3D, mas sem AR", () => {
    const prato = produtoDemo("prato-referencia-28cm");
    const semAr = { ...prato, modelo: { ...prato.modelo!, arHabilitado: false } };
    expect(montarDetalheProduto("demo", semAr).modelo?.arDisponivel).toBe(false);
  });
});

describe("montarListaRestaurantes", () => {
  it("gera link e estilo de tema para cada restaurante", () => {
    const lista = montarListaRestaurantes([...RESTAURANTES_DEMO, RESTAURANTE_EXTRA]);
    expect(lista.map((r) => r.href)).toEqual(["/demo", "/casa-noturna"]);
    expect(lista[1].estilo).toMatchObject({ "--marca-primaria": "#7c2d12" });
  });
});

describe("filtrarCardapio", () => {
  const secoes = montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO);

  it("normaliza a busca sem acentos e sem maiúsculas", () => {
    expect(normalizarBusca("  ÁGUA Mineral ")).toBe("agua mineral");
  });

  it("sem busca nem filtro devolve tudo", () => {
    expect(filtrarCardapio(secoes, { busca: "", so3d: false })).toEqual(secoes);
    expect(contarProdutos(secoes)).toBe(4);
  });

  it("busca pelo nome ignorando acentos e remove seções vazias", () => {
    const resultado = filtrarCardapio(secoes, { busca: "pao", so3d: false });
    expect(resultado.map((s) => s.slug)).toEqual(["entradas"]);
    expect(resultado[0].produtos.map((p) => p.nome)).toEqual(["Pão de queijo (porção)"]);
    expect(filtrarCardapio(secoes, { busca: "SUCO", so3d: false })[0].produtos[0].nome).toBe("Suco de laranja");
  });

  it("filtro 3D deixa só produtos com modelo utilizável", () => {
    const resultado = filtrarCardapio(secoes, { busca: "", so3d: true });
    expect(resultado.flatMap((s) => s.produtos.map((p) => p.id))).toEqual(["demo-prato-referencia", "demo-abacate"]);
    expect(resultado.every((s) => s.produtos.every((p) => p.tem3d))).toBe(true);
  });

  it("combina busca e filtro; sem resultado devolve lista vazia", () => {
    expect(filtrarCardapio(secoes, { busca: "suco", so3d: true })).toEqual([]);
    expect(filtrarCardapio(secoes, { busca: "xyz", so3d: false })).toEqual([]);
  });
});

describe("dietas e alergênicos", () => {
  const secoes = montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO);
  const ids = (filtro: Parameters<typeof filtrarCardapio>[1]) => filtrarCardapio(secoes, filtro).flatMap((s) => s.produtos.map((p) => p.id));

  it("o card e o detalhe levam o que o restaurante declarou", () => {
    const abacate = secoes.flatMap((s) => s.produtos).find((p) => p.id === "demo-abacate");
    expect(abacate?.dietas).toEqual(["vegano", "vegetariano", "sem-gluten", "sem-lactose"]);
    expect(montarDetalheProduto("demo", produtoDemo("pao-de-queijo"))).toMatchObject({ dietas: undefined, alergenos: ["leite", "ovo"] });
  });

  it("cada dieta escolhida precisa estar declarada no prato", () => {
    expect(ids({ busca: "", so3d: false, dietas: ["vegano"] })).toEqual(["demo-abacate"]);
    expect(ids({ busca: "", so3d: false, dietas: ["vegano", "sem-gluten"] })).toEqual(["demo-abacate"]);
    expect(ids({ busca: "", so3d: false, dietas: [] })).toHaveLength(contarProdutos(secoes));
  });

  it("combina dieta com busca e com o filtro 3D", () => {
    expect(ids({ busca: "abacate", so3d: true, dietas: ["sem-lactose"] })).toEqual(["demo-abacate"]);
    expect(ids({ busca: "suco", so3d: false, dietas: ["vegano"] })).toEqual([]);
  });
});
