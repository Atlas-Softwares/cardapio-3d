import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import HomePage from "./page";

// Teste de fumaça: garante que a configuração do Vitest + React funciona.
describe("HomePage", () => {
  it("mostra o nome do produto", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { name: "Cardápio 3D" })).toBeInTheDocument();
  });
});
