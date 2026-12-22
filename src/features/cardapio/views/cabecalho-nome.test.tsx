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

it("MVP só em português: sem seletor de idioma e ?lang=en ignorado, mesmo com inglês ligado no restaurante", async () => {
  const { idiomasAtivos } = await import("@/features/idiomas/models/idiomas");
  const { ProvedorIdioma } = await import("@/features/idiomas/view-models/contexto-idioma");
  window.history.replaceState(null, "", "/demo?lang=en");
  render(
    <ProvedorIdioma habilitados={idiomasAtivos(["en", "es"])}>
      <CabecalhoRestaurante
        cabecalho={{ nome: "Restaurante Demonstração", logo: "/modelos/demo/logo.svg", hrefCardapio: "/demo", avaliacao: null }}
      />
    </ProvedorIdioma>,
  );
  expect(screen.queryByLabelText(/^(Idioma|Language)$/)).not.toBeInTheDocument();
  expect(document.documentElement.lang).toBe("pt-BR");
  window.history.replaceState(null, "", "/");
});
