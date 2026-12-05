import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CATEGORIAS_DEMO, PRODUTOS_DEMO } from "../services/dados-demo";
import { montarCardapio } from "../view-models/cardapio-view-model";
import { CardapioView } from "./cardapio-view";
import { EsqueletoCardapio, EsqueletoProduto } from "./esqueletos";
import { NaoEncontradoView } from "./nao-encontrado-view";
import { ProdutoNaoEncontradoView } from "./produto-nao-encontrado-view";

/** Params da URL simulados para o useParams. */
const paramsAtuais: { restaurante?: string } = {};

// O setup global não simula useParams; este arquivo acrescenta.
vi.mock("next/navigation", () => ({
  useParams: () => paramsAtuais,
}));

/** Renderiza o cardápio da cantina (6 produtos, 1 com modelo 3D). */
function renderCantina() {
  render(<CardapioView nomeRestaurante="Cantina" secoes={montarCardapio("cantina-da-praca", CATEGORIAS_DEMO, PRODUTOS_DEMO)} />);
  return userEvent.setup();
}

/** Nomes das categorias na navegação presa no topo. */
function categoriasNaNavegacao(): string[] {
  const nav = screen.getByRole("navigation", { name: "Categorias" });
  return within(nav)
    .getAllByRole("link")
    .map((link) => link.textContent ?? "");
}

// Cada teste começa sem restaurante na URL.
beforeEach(() => {
  delete paramsAtuais.restaurante;
});

describe("CardapioView — busca e filtro", () => {
  it("busca pelo nome, sem diferenciar acentos, e esconde categorias vazias", async () => {
    const usuario = renderCantina();
    expect(categoriasNaNavegacao()).toEqual(["Teste de escala", "Massas", "Bebidas"]);

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar no cardápio pelo nome" }), "agua");

    expect(screen.getByRole("link", { name: /Água mineral/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Lasanha/ })).not.toBeInTheDocument();
    expect(categoriasNaNavegacao()).toEqual(["Bebidas"]);
    expect(screen.getByText("1 produto encontrado")).toBeInTheDocument();
  });

  it("filtro 'Com visualização 3D' liga e desliga", async () => {
    const usuario = renderCantina();
    const filtro = screen.getByRole("button", { name: "Com visualização 3D" });
    expect(filtro).toHaveAttribute("aria-pressed", "false");

    await usuario.click(filtro);
    expect(filtro).toHaveAttribute("aria-pressed", "true");
    expect(categoriasNaNavegacao()).toEqual(["Teste de escala"]);
    expect(screen.getByRole("link", { name: /Prato de referência/ })).toHaveAttribute(
      "href",
      "/cantina-da-praca/prato-referencia-28cm",
    );

    await usuario.click(filtro);
    expect(categoriasNaNavegacao()).toHaveLength(3);
  });

  it("sem resultado mostra aviso e o botão de limpar volta tudo", async () => {
    const usuario = renderCantina();
    await usuario.type(screen.getByRole("searchbox"), "feijoada");

    expect(screen.getByText("Nenhum produto encontrado.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Limpar busca e filtro" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(categoriasNaNavegacao()).toHaveLength(3);
  });

  it("navegação de categorias fica presa no topo, abaixo do cabeçalho", () => {
    renderCantina();
    expect(screen.getByRole("navigation", { name: "Categorias" }).className).toMatch(/sticky/);
  });
});

describe("Esqueletos de carregamento", () => {
  it("cardápio: anuncia o carregamento e mostra cards de esqueleto", () => {
    render(<EsqueletoCardapio />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o cardápio…");
    expect(screen.getAllByTestId("esqueleto-card")).toHaveLength(4);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
  });

  it("produto: anuncia o carregamento", () => {
    render(<EsqueletoProduto />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o produto…");
  });
});

describe("Telas de não encontrado (tema neutro)", () => {
  it("NaoEncontradoView aplica o tema neutro e mostra o caminho de volta", () => {
    render(<NaoEncontradoView titulo="Sumiu" mensagem="Não está aqui." href="/" rotuloLink="Início" />);
    expect(screen.getByRole("heading", { level: 1, name: "Sumiu" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("main").style.getPropertyValue("--marca-primaria")).toBe("#b83a0a"); // TEMA_PADRAO (Brasa)
  });

  it("produto não encontrado volta ao cardápio do restaurante da URL", () => {
    paramsAtuais.restaurante = "cantina-da-praca";
    render(<ProdutoNaoEncontradoView />);
    expect(screen.getByRole("heading", { name: "Produto não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/cantina-da-praca");
  });

  it("sem restaurante na URL, volta para a lista de restaurantes", () => {
    render(<ProdutoNaoEncontradoView />);
    expect(screen.getByRole("link", { name: "Ver os restaurantes" })).toHaveAttribute("href", "/");
  });
});
