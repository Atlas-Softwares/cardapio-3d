import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { LinkVoltarCardapio } from "./link-voltar-cardapio";

afterEach(() => history.replaceState(null, "", "/"));

it("preserva os filtros do detalhe no link de retorno e reflete o histórico", () => {
  history.replaceState(null, "", "/cantina/feijao?q=Feij%C3%A3o&3d=1");
  render(<LinkVoltarCardapio href="/cantina?origem=mesa#produto-feijao">Voltar ao cardápio</LinkVoltarCardapio>);
  const voltar = screen.getByRole("link", { name: "Voltar ao cardápio" });
  expect(voltar).toHaveAttribute("href", "/cantina?origem=mesa&q=Feij%C3%A3o&3d=1#produto-feijao");
  act(() => {
    history.replaceState(null, "", "/cantina/feijao");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(voltar).toHaveAttribute("href", "/cantina?origem=mesa#produto-feijao");
});
