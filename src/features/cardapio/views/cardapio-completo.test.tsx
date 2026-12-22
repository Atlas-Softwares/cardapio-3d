import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CATEGORIAS_EXTRA, PRODUTOS_EXTRA, RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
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

/** Renderiza o cardápio do demo (4 produtos em 3 categorias, 2 com modelo 3D). */
function renderDemo() {
  render(<CardapioView nomeRestaurante="Demo" secoes={montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO)} />);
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
  window.history.replaceState(null, "", "/");
});

describe("CardapioView — busca e filtro", () => {
  it("busca pelo nome, sem diferenciar acentos, e esconde categorias vazias", async () => {
    const usuario = renderDemo();
    expect(categoriasNaNavegacao()).toEqual(["Teste de escala", "Entradas", "Bebidas"]);

    await usuario.type(screen.getByRole("searchbox", { name: "Buscar prato ou bebida" }), "suco");

    expect(screen.getByRole("link", { name: /Suco de laranja/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Pão de queijo/ })).not.toBeInTheDocument();
    expect(categoriasNaNavegacao()).toEqual(["Bebidas"]);
    expect(screen.getByText("1 produto encontrado")).toBeInTheDocument();
  });

  it("chip 'Em 3D' (primeiro da barra) liga e desliga o filtro", async () => {
    const usuario = renderDemo();
    const filtro = screen.getByRole("button", { name: "Em 3D" });
    expect(filtro).toHaveAttribute("aria-pressed", "false");

    await usuario.click(filtro);
    expect(filtro).toHaveAttribute("aria-pressed", "true");
    expect(categoriasNaNavegacao()).toEqual(["Teste de escala", "Entradas"]);
    expect(screen.getByRole("link", { name: /Prato de referência/ })).toHaveAttribute(
      "href",
      "/demo/prato-referencia-28cm?3d=1",
    );

    await usuario.click(filtro);
    expect(categoriasNaNavegacao()).toHaveLength(3);
  });

  it("restaura os filtros e rola até o card da URL", async () => {
    window.history.replaceState(null, "", "/demo?q=refer%C3%AAncia&3d=1#produto-prato-referencia-28cm");
    const usuario = renderDemo();
    const card = document.getElementById("produto-prato-referencia-28cm")!;
    card.scrollIntoView = vi.fn();
    expect(screen.getByRole("searchbox")).toHaveValue("referência");
    expect(screen.getByRole("button", { name: "Em 3D" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(card.scrollIntoView).toHaveBeenCalled());
    await usuario.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(window.location.search).toBe("?3d=1");
    expect(window.location.hash).toBe("");
  });

  it("sem resultado mostra o estado vazio da tela 8 e 'Ver cardápio completo' volta tudo", async () => {
    const usuario = renderDemo();
    await usuario.type(screen.getByRole("searchbox"), "feijoada ");

    expect(screen.getByRole("heading", { level: 2, name: "Nenhum prato com “feijoada”" })).toBeInTheDocument();
    expect(screen.getByText("Confira a escrita ou veja o cardápio completo.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Ver cardápio completo" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    // O botão some com o estado vazio: o foco vai para a busca, não para o <body>.
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(categoriasNaNavegacao()).toHaveLength(3);
  });

  it("barra de chips fica presa no topo, abaixo do cabeçalho, com chips de 44 px", () => {
    renderDemo();
    const barra = screen.getByTestId("barra-categorias");
    expect(barra.className.split(" ")).toContain("sticky");
    expect(barra.className).toContain("top-[var(--altura-cabecalho");
    expect(barra).toContainElement(screen.getByRole("navigation", { name: "Categorias" }));
    for (const chip of [screen.getByRole("button", { name: "Em 3D" }), ...within(barra).getAllByRole("link")]) {
      expect(chip).toHaveClass("h-toque");
    }
  });

  it("cada lista de cards tem coluna minmax(0, 1fr) (grid-cols-1) e não estoura a tela", () => {
    renderDemo();
    // O jsdom não calcula layout: a classe é o que impede a descrição de uma linha
    // de alargar a coluna (achado A1 do teste no navegador 3).
    const listas = screen.getAllByRole("region").map((secao) => within(secao).getByRole("list"));
    expect(listas.length).toBeGreaterThan(0);
    for (const lista of listas) expect(lista).toHaveClass("grid", "grid-cols-1", "sm:grid-cols-2");
  });

  it("a primeira categoria começa ativa (aria-current) e só ela", () => {
    renderDemo();
    const nav = screen.getByRole("navigation", { name: "Categorias" });
    const ativos = within(nav).getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "true");
    expect(ativos.map((link) => link.textContent)).toEqual(["Teste de escala"]);
  });

  it("botão X limpa a busca e devolve o foco ao campo", async () => {
    const usuario = renderDemo();
    const campo = screen.getByRole("searchbox", { name: "Buscar prato ou bebida" });
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();

    await usuario.type(campo, "suco");
    await usuario.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(campo).toHaveValue("");
    expect(campo).toHaveFocus();
    expect(categoriasNaNavegacao()).toHaveLength(3);
  });

  it("só o filtro 'Em 3D' sem resultado: título sem termo de busca", async () => {
    const usuario = userEvent.setup();
    // Restaurante de teste: nenhum prato com modelo 3D.
    render(<CardapioView nomeRestaurante="Casa Noturna" secoes={montarCardapio(RESTAURANTE_EXTRA.slug, CATEGORIAS_EXTRA, PRODUTOS_EXTRA)} />);
    await usuario.click(screen.getByRole("button", { name: "Em 3D" }));
    expect(screen.getByRole("heading", { level: 2, name: "Nenhum prato em 3D" })).toBeInTheDocument();
    expect(screen.getByText("Veja o cardápio completo.")).toBeInTheDocument();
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
    expect(screen.getByRole("main").style.getPropertyValue("--marca-primaria")).toBe("#d0211c"); // TEMA_PADRAO (Pimenta)
  });

  it("produto não encontrado volta ao cardápio do restaurante da URL", () => {
    paramsAtuais.restaurante = "demo";
    render(<ProdutoNaoEncontradoView />);
    expect(screen.getByRole("heading", { name: "Produto não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/demo");
  });

  it("sem restaurante na URL, volta para a lista de restaurantes", () => {
    render(<ProdutoNaoEncontradoView />);
    expect(screen.getByRole("link", { name: "Ver os restaurantes" })).toHaveAttribute("href", "/");
  });
});

describe("CardapioView — foco ao abrir um prato", () => {
  it("o toque no card guarda a posição dele e pede o foco no título do produto", async () => {
    const { consumirFoco, limparFocoNavegacao, topoDoCardAberto } = await import("../view-models/foco-navegacao");
    limparFocoNavegacao();
    const usuario = renderDemo();
    const card = screen.getByRole("link", { name: /Pão de queijo/ });
    card.getBoundingClientRect = () => ({ top: 280 } as DOMRect);
    await usuario.click(card);
    expect(consumirFoco("produto")).toBe(true);
    expect(topoDoCardAberto(card.closest("li")!.id)).toBe(280);
  });
});
