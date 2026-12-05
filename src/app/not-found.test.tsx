import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import NaoEncontrado, { metadata } from "./not-found";

describe("not-found geral", () => {
  it("mostra a mensagem no tema neutro com volta à lista de restaurantes", () => {
    render(<NaoEncontrado />);
    expect(screen.getByRole("heading", { level: 1, name: "Cardápio não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver os restaurantes" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("main").style.getPropertyValue("--marca-fundo")).toBe("#fbf8f3"); // TEMA_PADRAO (Brasa)
    expect(metadata.title).toBe("Página não encontrada — Cardápio 3D");
  });
});
