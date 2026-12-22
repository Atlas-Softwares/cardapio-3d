// @vitest-environment node
// Gera o PNG de verdade: se o desenho usar algo que o gerador (Satori) não aceita
// (ex.: div com vários filhos sem display flex), o teste quebra aqui e não em produção.
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import { razaoDeContraste } from "@/features/cardapio/models/tema-contraste";
import { TAMANHO_PREVIA, ajusteDaFoto, coresDaPrevia, montarPreviaProduto, montarPreviaRestaurante } from "../view-models/previa-view-model";
import { previaProduto, previaRestaurante } from "./previa-og";

/** Restaurante de fundo escuro, para conferir o contraste derivado. */
const restaurante: Restaurante = {
  slug: "bistro",
  nome: "Bistrô Aurora",
  descricao: "Cozinha de bistrô com pratos do dia e sobremesas da casa, servidos com calma.",
  logo: "/marca.svg",
  tema: { primaria: "#b45309", secundaria: "#fbbf24", fundo: "#1c1917", texto: "#fafaf9" },
};

/** Produto com modelo 3D utilizável. */
const produto: Produto = {
  id: "p1",
  restauranteSlug: "bistro",
  slug: "pudim",
  categoriaSlug: "sobremesas",
  nome: "Pudim de leite",
  descricao: "Fatia.",
  precoCentavos: 1200,
  foto: { url: "/pudim.svg", descricao: "Pudim", ilustrativa: true },
  modelo: {
    glbUrl: "/m.glb", posterUrl: "/p.png", dimensoes: { larguraCm: 12, profundidadeCm: 12, alturaCm: 5 },
    validacaoEscala: "validada-aparelho", arHabilitado: true, origem: "demonstrativo",
  },
};

/** JPEG mínimo em `data:` URL, como o leitor de imagens entrega. */
async function jpegDeTeste(largura: number, altura: number) {
  const bytes = await sharp({ create: { width: largura, height: altura, channels: 3, background: "#c08040" } }).jpeg().toBuffer();
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

/** Gera o PNG e devolve as medidas lidas do arquivo. */
async function gerar(elemento: React.ReactElement) {
  const resposta = new ImageResponse(elemento, TAMANHO_PREVIA);
  expect(resposta.headers.get("content-type")).toBe("image/png");
  return sharp(Buffer.from(await resposta.arrayBuffer())).metadata();
}

describe("view-model da prévia", () => {
  it("usa as cores do tema com contraste para o texto", () => {
    const cores = coresDaPrevia(restaurante);
    expect(cores.fundo).toBe("#1c1917");
    expect(razaoDeContraste(cores.textoSuave, cores.fundo)).toBeGreaterThanOrEqual(4.5);
    expect(razaoDeContraste(cores.destaque, cores.fundo)).toBeGreaterThanOrEqual(3);
    expect(razaoDeContraste(cores.sobreSelo, cores.selo)).toBeGreaterThanOrEqual(4.5);
  });

  it("prato: nome, preço, restaurante e selo de 3D só com modelo utilizável", () => {
    const previa = montarPreviaProduto(restaurante, produto, null);
    expect(previa).toMatchObject({ restaurante: "Bistrô Aurora", titulo: "Pudim de leite", selo: "Veja em 3D na sua mesa", imagem: null });
    expect(previa.detalhe).toMatch(/^R\$\s12,00$/);
    expect(previa.alt).toMatch(/^Pudim de leite, R\$\s12,00, no cardápio de Bistrô Aurora$/);
    expect(montarPreviaProduto(restaurante, { ...produto, modelo: undefined }, null).selo).toBeUndefined();
  });

  it("foto enviada corta para preencher; ilustração SVG cabe inteira", () => {
    expect(ajusteDaFoto("/arquivos/a/b/c.webp")).toBe("cover");
    expect(ajusteDaFoto("/modelos/demo/foto.SVG")).toBe("contain");
  });

  it("nomes longos são encurtados", () => {
    const longo = "Prato ".repeat(30).trim();
    const previa = montarPreviaProduto({ ...restaurante, nome: longo }, { ...produto, nome: longo }, null);
    expect(previa.titulo.length).toBeLessThanOrEqual(70);
    expect(previa.restaurante.length).toBeLessThanOrEqual(48);
    expect(previa.titulo.endsWith("…")).toBe(true);
  });

  it("restaurante: nome, descrição curta (quando houver) e selo do cardápio", () => {
    expect(montarPreviaRestaurante(restaurante, null)).toMatchObject({ titulo: "Bistrô Aurora", selo: "Cardápio digital", alt: "Cardápio de Bistrô Aurora" });
    expect(montarPreviaRestaurante({ ...restaurante, descricao: undefined }, null).detalhe).toBeUndefined();
  });
});

describe("imagem de prévia (PNG 1200×630)", () => {
  it("prato com foto e com nome longo", async () => {
    const foto = await jpegDeTeste(520, 630);
    expect(await gerar(previaProduto(montarPreviaProduto(restaurante, produto, foto)))).toMatchObject({ format: "png", width: 1200, height: 630 });
    const longo = { ...produto, nome: "Risoto de cogumelos frescos com parmesão e ervas da horta", modelo: undefined };
    expect(await gerar(previaProduto(montarPreviaProduto(restaurante, longo, foto)))).toMatchObject({ width: 1200 });
  });

  it("prato sem foto (leitura falhou) ainda gera a imagem", async () => {
    expect(await gerar(previaProduto(montarPreviaProduto(restaurante, produto, null)))).toMatchObject({ format: "png" });
  });

  it("restaurante com e sem logo, com e sem descrição", async () => {
    const logo = await jpegDeTeste(220, 220);
    expect(await gerar(previaRestaurante(montarPreviaRestaurante(restaurante, logo)))).toMatchObject({ format: "png", height: 630 });
    const semNada = { ...restaurante, nome: "Cantina da Praça e Companhia Limitada", descricao: undefined };
    expect(await gerar(previaRestaurante(montarPreviaRestaurante(semNada, null)))).toMatchObject({ format: "png" });
  });
});
