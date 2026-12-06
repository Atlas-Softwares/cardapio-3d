import { render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
import { removerRestauranteExtra, semearRestauranteExtra } from "@/test/semear-restaurante-extra";

import HomePage from "./page";

// A semente só cria o demo; o segundo restaurante é do teste, para conferir as cores de cada card.
beforeAll(semearRestauranteExtra);
afterAll(removerRestauranteExtra);

describe("HomePage", () => {
  it("mostra o nome do produto", async () => {
    render(await HomePage());
    expect(screen.getByRole("heading", { level: 1, name: "Cardápio 3D" })).toBeInTheDocument();
  });

  it("lista os restaurantes publicados com link para o cardápio de cada um", async () => {
    render(await HomePage());
    expect(screen.getByRole("heading", { name: "Restaurantes de demonstração" })).toBeInTheDocument();
    const demo = screen.getByRole("link", { name: /Restaurante Demonstração/ });
    expect(demo).toHaveAttribute("href", "/demo");
    const extra = screen.getByRole("link", { name: /Casa Noturna/ });
    expect(extra).toHaveAttribute("href", `/${RESTAURANTE_EXTRA.slug}`);
    // Cada card usa as cores do próprio restaurante.
    expect(demo.style.getPropertyValue("--marca-primaria")).toBe("#14532d");
    expect(extra.style.getPropertyValue("--marca-primaria")).toBe(RESTAURANTE_EXTRA.tema.primaria);
  });
});
