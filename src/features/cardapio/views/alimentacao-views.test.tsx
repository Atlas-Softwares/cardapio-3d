import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Produto } from "../models/produto";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO } from "../services/dados-demo";
import { montarCardapio, montarCardProduto } from "../view-models/cardapio-view-model";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { CardProduto } from "./card-produto";
import { CardapioView } from "./cardapio-view";
import { ProdutoView } from "./produto-view";

// O setup global não simula useParams; aqui a URL do jsdom faz o papel do roteador.
vi.mock("next/navigation", () => ({
  useParams: () => ({ restaurante: "demo" }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
}));

/** Busca um produto da demo pelo slug (falha o teste se não existir). */
function produtoDemo(slug: string): Produto {
  const produto = PRODUTOS_DEMO.find((p) => p.slug === slug);
  if (!produto) throw new Error(`produto ${slug} não existe`);
  return produto;
}

beforeEach(() => { window.history.replaceState(null, "", "/demo"); });

describe("CardProduto — selos de dieta", () => {
  it("mostra no máximo 2 selos e resume o resto em +N", () => {
    const { container } = render(<CardProduto produto={montarCardProduto("demo", produtoDemo("abacate-demonstrativo"))} />);
    expect(screen.getByText("Vegano")).toBeInTheDocument();
    expect(screen.getByText("Vegetariano")).toBeInTheDocument();
    expect(screen.queryByText("Sem glúten")).not.toBeInTheDocument();
    expect(screen.getByText("+2")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Mais 2 dietas")).toHaveClass("sr-only");
    expect(container.querySelectorAll("svg.lucide-leaf")).toHaveLength(2);
  });

  it("usa o singular com 3 dietas e não mostra nada sem dietas", () => {
    const tres = { ...produtoDemo("abacate-demonstrativo"), dietas: ["vegano" as const, "vegetariano" as const, "sem-gluten" as const] };
    const { unmount } = render(<CardProduto produto={montarCardProduto("demo", tres)} />);
    expect(screen.getByText("Mais 1 dieta")).toBeInTheDocument();
    unmount();
    render(<CardProduto produto={montarCardProduto("demo", produtoDemo("suco-de-laranja"))} />);
    expect(screen.queryByText(/Vegano|Mais \d/)).not.toBeInTheDocument();
  });
});

describe("ProdutoView — dietas e alergênicos", () => {
  it("lista o que o restaurante declarou, com o aviso de alergia", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("pao-de-queijo"))} />);
    const secao = screen.getByRole("region", { name: "Dietas e alergênicos" });
    expect(within(secao).getByText("Dietas").nextElementSibling).toHaveTextContent("Não informadas");
    expect(within(secao).getByText("Contém").nextElementSibling).toHaveTextContent("Leite, Ovo");
    expect(within(secao).getByText("Informação do restaurante. Em caso de alergia, confirme com a equipe.")).toBeInTheDocument();
  });

  it("diz quando os alergênicos não foram informados", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("abacate-demonstrativo"))} />);
    const secao = screen.getByRole("region", { name: "Dietas e alergênicos" });
    expect(within(secao).getByText("Dietas").nextElementSibling).toHaveTextContent("Vegano, Vegetariano, Sem glúten, Sem lactose");
    expect(within(secao).getByText("Contém").nextElementSibling).toHaveTextContent("Alergênicos não informados");
  });
});

describe("CardapioView — filtros de dieta", () => {
  /** Renderiza o cardápio da demo. */
  function renderDemo() {
    render(<CardapioView nomeRestaurante="Demo" secoes={montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO)} />);
    return userEvent.setup();
  }

  it("filtra pela dieta, leva a seleção para a URL e para o link do card", async () => {
    const usuario = renderDemo();
    const grupo = screen.getByRole("group", { name: "Dietas" });
    expect(within(grupo).getAllByRole("button").map((b) => b.textContent)).toEqual(["Vegano", "Vegetariano", "Sem glúten", "Sem lactose"]);

    await usuario.click(within(grupo).getByRole("button", { name: "Sem glúten" }));
    await usuario.click(within(grupo).getByRole("button", { name: "Vegano" }));
    expect(within(grupo).getByRole("button", { name: "Vegano" })).toHaveAttribute("aria-pressed", "true");
    expect(window.location.search).toBe("?dieta=vegano%2Csem-gluten");
    expect(screen.getByText("1 produto encontrado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Abacate/ })).toHaveAttribute("href", "/demo/abacate-demonstrativo?dieta=vegano%2Csem-gluten");

    await usuario.click(within(grupo).getByRole("button", { name: "Vegano" }));
    expect(window.location.search).toBe("?dieta=sem-gluten");
  });

  it("sem resultado mantém os chips à vista e 'Ver cardápio completo' limpa as dietas", async () => {
    window.history.replaceState(null, "", "/demo?dieta=vegano");
    const usuario = renderDemo();
    await usuario.type(screen.getByRole("searchbox"), "suco");

    // Busca e dieta ao mesmo tempo: o título cita as duas causas (O3 do roteiro 5).
    expect(screen.getByRole("heading", { level: 2, name: "Nenhum prato com “suco” nas dietas selecionadas" })).toBeInTheDocument();
    expect(screen.getByText("Confira a escrita, altere os filtros ou veja o cardápio completo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vegano" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("navigation", { name: "Categorias" })).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Ver cardápio completo" }));
    expect(window.location.search).toBe("");
    expect(screen.getByRole("button", { name: "Vegano" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("navigation", { name: "Categorias" })).toBeInTheDocument();
  });
});
