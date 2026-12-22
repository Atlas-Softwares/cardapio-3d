import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProvedorIdioma, useIdioma } from "../view-models/contexto-idioma";
import type { IdiomaExtra } from "../models/idiomas";
import { SeletorIdioma } from "./seletor-idioma";

/** Texto da tela que deve mudar com o idioma. */
function Texto() {
  const { t } = useIdioma();
  return <p>{t.cardapio.limparBusca}</p>;
}

/** Cabeçalho mínimo: seletor e um texto traduzido. */
function montar(habilitados: IdiomaExtra[]) {
  return render(<ProvedorIdioma habilitados={habilitados}><SeletorIdioma /><Texto /></ProvedorIdioma>);
}

beforeEach(() => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["pt-BR"]);
  sessionStorage.clear();
  window.history.replaceState(null, "", "/demo");
});

afterEach(() => vi.restoreAllMocks());

describe("SeletorIdioma", () => {
  it("restaurante só em português não mostra o seletor", () => {
    montar([]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("lista português e os idiomas ligados, com nome acessível e lang em cada opção", () => {
    montar(["es"]);
    const seletor = screen.getByRole("combobox", { name: "Idioma" });
    const opcoes = within(seletor).getAllByRole("option");
    expect(opcoes.map((opcao) => opcao.textContent)).toEqual(["Português", "Español"]);
    expect(opcoes[1]).toHaveAttribute("lang", "es");
    expect(seletor).toHaveValue("pt");
  });

  it("trocar no seletor traduz a tela e a sigla visível", () => {
    const { container } = montar(["en", "es"]);
    fireEvent.change(screen.getByRole("combobox", { name: "Idioma" }), { target: { value: "en" } });
    expect(screen.getByText("Clear search")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
    expect(container.querySelector("span[aria-hidden]")).toHaveTextContent("en");
  });

  it("valor desconhecido é ignorado", () => {
    montar(["en"]);
    const seletor = screen.getByRole("combobox", { name: "Idioma" });
    fireEvent.change(seletor, { target: { value: "fr" } });
    expect(screen.getByText("Limpar busca")).toBeInTheDocument();
  });
});
