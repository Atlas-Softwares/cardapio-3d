import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TrocarSenhaView } from "./trocar-senha-view";
import { trocarSenhaTemporaria } from "../services/acoes-senha-temporaria";

vi.mock("../services/acoes-sessao", () => ({ sairDoPainel: async () => {} }));
vi.mock("../services/acoes-senha-temporaria", () => ({ trocarSenhaTemporaria: vi.fn() }));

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
    expect(screen.getByLabelText("Nova senha")).toHaveAccessibleDescription(/Use de 12 a 128 caracteres/);
  });

  it.each([
    ["As senhas precisam ser iguais.", "Confirme a nova senha", "Nova senha"],
    ["Escolha uma senha diferente da temporária.", "Nova senha", "Confirme a nova senha"],
  ])("associa %s ao campo correto", async (erro, rotulo, outroRotulo) => {
    vi.mocked(trocarSenhaTemporaria).mockResolvedValueOnce(erro);
    render(<TrocarSenhaView />);
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "nova-senha-123" } });
    fireEvent.change(screen.getByLabelText("Confirme a nova senha"), { target: { value: "outra-senha-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar senha" }));
    expect(await screen.findByText(erro)).toHaveAttribute("role", "alert");
    const campo = screen.getByLabelText(rotulo);
    expect(campo).toHaveAccessibleDescription(expect.stringContaining(erro));
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(outroRotulo)).not.toHaveAttribute("aria-invalid");
  });
});
