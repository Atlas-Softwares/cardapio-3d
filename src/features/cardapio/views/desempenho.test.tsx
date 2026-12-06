import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CATEGORIAS_DEMO, PRODUTOS_DEMO } from "../services/dados-demo";
import { montarCardapio } from "../view-models/cardapio-view-model";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { CabecalhoRestaurante } from "./cabecalho-restaurante";
import { CardapioView } from "./cardapio-view";
import { ProdutoView } from "./produto-view";

/** Marca se algum código importou o model-viewer (≈1 MB) durante o teste. */
const modelViewer = vi.hoisted(() => ({ importado: false }));

// Se o pacote for importado, o mock registra; a página só pode baixá-lo quando
// o cliente toca em "Girar em 3D" ou "Ver na minha mesa" (docs/ESCOPO.md, item 6).
vi.mock("@google/model-viewer", () => {
  modelViewer.importado = true;
  return {};
});

/** Lista recursivamente os arquivos .ts/.tsx de uma pasta (sem testes). */
function arquivosFonte(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return arquivosFonte(caminho);
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) && !nome.endsWith(".d.ts") ? [caminho] : [];
  });
}

describe("desempenho — carga do modelo 3D sob demanda", () => {
  it("nenhum arquivo de src/ importa o model-viewer de forma estática (só import type ou import())", () => {
    const estatico = /^\s*import\s+(?!type\b)[^;]*["']@google\/model-viewer["']/m;
    const culpados = arquivosFonte(join(process.cwd(), "src")).filter((arquivo) =>
      estatico.test(readFileSync(arquivo, "utf8")),
    );
    expect(culpados).toEqual([]);
  });

  it("abrir a página do produto não baixa o model-viewer antes do toque em 'Girar em 3D'", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", PRODUTOS_DEMO.find((p) => p.id === "demo-abacate")!)} />);
    expect(screen.getByRole("button", { name: "Girar em 3D" })).toBeInTheDocument();
    expect(modelViewer.importado).toBe(false);
  });
});

describe("desempenho — imagens", () => {
  it("foto principal do produto carrega já, com prioridade alta e sizes da largura exibida", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", PRODUTOS_DEMO.find((p) => p.id === "demo-suco")!)} />);
    const foto = screen.getByRole("img", { name: "Ilustração de um copo de suco de laranja" });
    expect(foto).toHaveAttribute("loading", "eager");
    expect(foto).toHaveAttribute("fetchpriority", "high");
    expect(foto).toHaveAttribute("sizes", "(min-width: 768px) 736px, calc(100vw - 2rem)");
  });

  it("só os 2 primeiros cards carregam já; os outros ficam lazy; todos com sizes", () => {
    render(<CardapioView nomeRestaurante="Cantina" secoes={montarCardapio("cantina-da-praca", CATEGORIAS_DEMO, PRODUTOS_DEMO)} />);
    const fotos = screen.getAllByRole("listitem").flatMap((item) => within(item).queryAllByRole("img"));
    expect(fotos).toHaveLength(6);
    expect(fotos.map((foto) => foto.getAttribute("loading"))).toEqual(["eager", "lazy", "lazy", "lazy", "lazy", "lazy"]);
    expect(fotos.filter((foto) => foto.getAttribute("fetchpriority") === "high")).toEqual([fotos[0]]);
    for (const foto of fotos) expect(foto).toHaveAttribute("sizes", "(min-width: 640px) 144px, 128px");
  });

  it("logo do cabeçalho fixo carrega já", () => {
    render(
      <CabecalhoRestaurante cabecalho={{ nome: "R", logo: "/modelos/r/logo.svg", hrefCardapio: "/r", avaliacao: null }} />,
    );
    expect(screen.getByRole("link", { name: "R" }).querySelector("img")).toHaveAttribute("loading", "eager");
  });
});
