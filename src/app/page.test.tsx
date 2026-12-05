import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

describe("HomePage", () => {
  it("mostra o nome do produto", async () => {
    render(await HomePage());
    expect(screen.getByRole("heading", { level: 1, name: "Cardápio 3D" })).toBeInTheDocument();
  });

  it("lista os restaurantes de demonstração com link para o cardápio de cada um", async () => {
    render(await HomePage());
    expect(screen.getByRole("heading", { name: "Restaurantes de demonstração" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Restaurante Demonstração/ })).toHaveAttribute("href", "/demo");
    const aurora = screen.getByRole("link", { name: /Bistrô Aurora/ });
    expect(aurora).toHaveAttribute("href", "/bistro-aurora");
    // Cada card usa as cores do próprio restaurante.
    expect(aurora.style.getPropertyValue("--marca-primaria")).toBe("#7c2d12");
    expect(screen.getByRole("link", { name: /Cantina da Praça/ })).toHaveAttribute("href", "/cantina-da-praca");
  });
});
