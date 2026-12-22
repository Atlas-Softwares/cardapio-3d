import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Categoria } from "../models/categoria";
import { estaEsgotado, hojeNoBrasil } from "../models/disponibilidade";
import type { Produto } from "../models/produto";
import { aplicarDisponibilidade, montarCardapio } from "../view-models/cardapio-view-model";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { AvisoEsgotado } from "./aviso-esgotado";
import { CardapioView } from "./cardapio-view";

vi.mock("next/navigation", () => ({ useParams: () => ({}) }));

/** 22h de 05/12 em Brasília (01h de 06/12 em UTC). */
const noiteDoDia5 = new Date("2026-12-06T01:00:00Z");

const categorias: Categoria[] = [
  { id: "c1", slug: "pratos", nome: "Pratos", ordem: 1, restauranteSlug: "casa" },
  { id: "c2", slug: "bebidas", nome: "Bebidas", ordem: 2, restauranteSlug: "casa" },
];

/** Produto mínimo do cardápio. */
function produto(slug: string, categoriaSlug: string, extra: Partial<Produto> = {}): Produto {
  return {
    id: slug, slug, restauranteSlug: "casa", categoriaSlug, nome: slug[0].toUpperCase() + slug.slice(1), descricao: "",
    precoCentavos: 1000, foto: { url: "/foto.png", descricao: `Foto de ${slug}`, ilustrativa: false }, ...extra,
  };
}

const produtos = [
  produto("risoto", "pratos", { esgotadoEm: "2026-12-05", destaque: true }),
  produto("lasanha", "pratos", { destaque: true }),
  produto("salada", "pratos"),
  produto("suco", "bebidas", { destaque: true }),
];

/** Nomes dos cards de uma seção, na ordem da tela. */
function cardsDe(nomeSecao: string) {
  const secao = screen.getByRole("region", { name: nomeSecao });
  return within(secao).getAllByRole("link").map((link) => link.textContent ?? "");
}

beforeEach(() => {
  window.history.replaceState(null, "", "/casa");
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: noiteDoDia5 });
});
afterEach(() => vi.useRealTimers());

describe("regra do dia", () => {
  it("usa o dia de Brasília e, sem data no aparelho, confia na marcação do servidor", () => {
    expect(hojeNoBrasil(new Date("2026-12-06T02:59:00Z"))).toBe("2026-12-05");
    expect(hojeNoBrasil(new Date("2026-12-06T03:00:00Z"))).toBe("2026-12-06");
    expect(estaEsgotado(undefined, null)).toBe(false);
    expect(estaEsgotado(null, "2026-12-05")).toBe(false);
    expect(estaEsgotado("2026-12-05", null)).toBe(true);
    expect(estaEsgotado("2026-12-05", "2026-12-05")).toBe(true);
    expect(estaEsgotado("2026-12-05", "2026-12-06")).toBe(false);
  });

  it("leva o esgotado para o fim da categoria e o tira dos destaques, sem mudar a ordem dos demais", () => {
    const secoes = montarCardapio("casa", categorias, produtos);
    const { secoes: doDia, destaques } = aplicarDisponibilidade(secoes, "2026-12-05");
    expect(doDia[0].produtos.map(({ id, esgotado }) => [id, esgotado])).toEqual([
      ["lasanha", false], ["salada", false], ["risoto", true],
    ]);
    expect(destaques.map(({ id }) => id)).toEqual(["lasanha", "suco"]);
    const amanha = aplicarDisponibilidade(secoes, "2026-12-06");
    expect(amanha.secoes[0].produtos.map(({ id }) => id)).toEqual(["risoto", "lasanha", "salada"]);
    expect(amanha.destaques.map(({ id }) => id)).toEqual(["risoto", "lasanha", "suco"]);
  });
});

describe("cardápio com esgotados e destaques", () => {
  it("mostra Destaques antes das categorias e o esgotado no fim, com selo no nome do link", () => {
    render(<CardapioView nomeRestaurante="Casa" secoes={montarCardapio("casa", categorias, produtos)} />);
    const titulos = screen.getAllByRole("heading", { level: 2 }).map((titulo) => titulo.textContent);
    expect(titulos).toEqual(["Destaques", "Pratos", "Bebidas"]);
    expect(cardsDe("Destaques")).toEqual([expect.stringMatching(/^Lasanha/), expect.stringMatching(/^Suco/)]);
    expect(cardsDe("Pratos").map((nome) => nome.split("R$")[0])).toEqual(["Lasanha", "Salada", "Risoto"]);
    const esgotado = screen.getByRole("link", { name: /Risoto.*Esgotado hoje/ });
    expect(esgotado).toHaveAttribute("data-esgotado", "true");
    expect(within(esgotado).getByRole("img")).toHaveClass("opacity-50", "grayscale");
    // Os destaques não ganham âncora própria: o id do card fica único na página.
    expect(document.querySelectorAll("#produto-lasanha")).toHaveLength(1);
    // A foto prioritária passa a ser a do primeiro destaque.
    expect(within(screen.getByRole("region", { name: "Destaques" })).getAllByRole("img")[0]).toHaveAttribute("fetchpriority", "high");
  });

  it("esconde Destaques durante a busca, mas o esgotado continua nos resultados", () => {
    render(<CardapioView nomeRestaurante="Casa" secoes={montarCardapio("casa", categorias, produtos)} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar prato ou bebida" }), { target: { value: "risoto" } });
    expect(screen.queryByRole("region", { name: "Destaques" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Risoto.*Esgotado hoje/ })).toBeInTheDocument();
  });

  it("vira o dia no aparelho sem recarregar: o prato volta e reaparece nos destaques", () => {
    render(<CardapioView nomeRestaurante="Casa" secoes={montarCardapio("casa", categorias, produtos)} />);
    expect(screen.getByText("Esgotado hoje")).toBeInTheDocument();
    act(() => {
      vi.setSystemTime(new Date("2026-12-06T03:00:30Z"));
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.queryByText("Esgotado hoje")).not.toBeInTheDocument();
    expect(cardsDe("Destaques")).toHaveLength(3);
  });

  it("sem destaques, não mostra a seção", () => {
    const semDestaque = produtos.map((item) => ({ ...item, destaque: false }));
    render(<CardapioView nomeRestaurante="Casa" secoes={montarCardapio("casa", categorias, semDestaque)} />);
    expect(screen.queryByRole("region", { name: "Destaques" })).not.toBeInTheDocument();
  });
});

describe("aviso na página do prato", () => {
  it("avisa que o prato acabou hoje e some quando a marcação é de outro dia", () => {
    const detalhe = montarDetalheProduto("casa", produtos[0]);
    expect(detalhe.esgotadoEm).toBe("2026-12-05");
    const { rerender } = render(<AvisoEsgotado esgotadoEm={detalhe.esgotadoEm} />);
    expect(screen.getByText(/Este prato acabou por hoje/)).toHaveTextContent("Esgotado hoje. Este prato acabou por hoje.");
    rerender(<AvisoEsgotado esgotadoEm="2026-12-04" />);
    expect(screen.queryByText(/acabou por hoje/)).not.toBeInTheDocument();
    rerender(<AvisoEsgotado />);
    expect(screen.queryByText(/acabou por hoje/)).not.toBeInTheDocument();
  });

  it("no servidor (sem relógio) usa a marcação já conferida pela consulta", () => {
    // Mesmo com o relógio em outro dia, o HTML do servidor não lê a data.
    vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
    expect(renderToString(<AvisoEsgotado esgotadoEm="2026-12-05" />)).toContain("Este prato acabou por hoje.");
    expect(renderToString(<AvisoEsgotado />)).toBe("");
  });
});
