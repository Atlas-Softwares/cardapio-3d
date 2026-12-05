import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { CabecalhoRestaurante } from "./cabecalho-restaurante";

it("nome do restaurante quebra em até 2 linhas em vez de cortar numa linha só", () => {
  render(
    <CabecalhoRestaurante
      cabecalho={{ nome: "Restaurante Demonstração", logo: "/modelos/demo/logo.svg", hrefCardapio: "/demo", avaliacao: null }}
    />,
  );
  const nome = screen.getByText("Restaurante Demonstração");
  expect(nome).toHaveClass("line-clamp-2");
  expect(nome).not.toHaveClass("truncate");
});
