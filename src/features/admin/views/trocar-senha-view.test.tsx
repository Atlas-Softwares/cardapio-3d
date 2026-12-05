import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TrocarSenhaView } from "./trocar-senha-view";

vi.mock("../services/acoes-sessao", () => ({ sairDoPainel: async () => {} }));
vi.mock("../services/acoes-senha-temporaria", () => ({ trocarSenhaTemporaria: async () => "" }));

describe("TrocarSenhaView", () => {
  it("pede a nova senha duas vezes com 12 a 128 caracteres", () => {
    render(<TrocarSenhaView />);
    expect(screen.getByRole("heading", { name: "Crie sua senha" })).toBeInTheDocument();
    for (const rotulo of ["Nova senha", "Confirme a nova senha"]) {
      const campo = screen.getByLabelText(rotulo);
      expect(campo).toHaveAttribute("type", "password");
      expect(campo).toHaveAttribute("minLength", "12");
      expect(campo).toHaveAttribute("maxLength", "128");
      expect(campo).toHaveAttribute("autoComplete", "new-password");
    }
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });
});
