import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { convidarAdmin } from "../services/acoes-plataforma";
import { PlataformaView } from "./plataforma-view";

vi.mock("@/features/admin/services/acoes-sessao", () => ({ sairDoPainel: async () => {} }));
vi.mock("../services/acoes-plataforma", () => ({
  criarRestaurante: vi.fn(async () => ({ sucesso: "Restaurante criado." })),
  alterarPublicacao: vi.fn(async () => ({ sucesso: "Cardápio publicado." })),
  convidarAdmin: vi.fn(),
}));

const restaurantes = [
  { id: "r1", slug: "casa-aberta", nome: "Casa Aberta", publicado: true },
  { id: "r2", slug: "casa-nova", nome: "Casa Nova", publicado: false },
];

beforeEach(() => vi.mocked(convidarAdmin).mockReset());

describe("PlataformaView", () => {
  it("lista os restaurantes com o estado de publicação", () => {
    render(<PlataformaView restaurantes={restaurantes} />);
    expect(screen.getByText("2 cadastros")).toBeInTheDocument();
    const [aberta, nova] = screen.getAllByRole("listitem");
    expect(within(aberta).getByText("Publicado")).toBeInTheDocument();
    expect(within(aberta).getByRole("link", { name: "/casa-aberta" })).toHaveAttribute("href", "/casa-aberta");
    expect(within(aberta).getByRole("button", { name: "Despublicar cardápio" })).toBeInTheDocument();
    expect(within(nova).getByText("Em preparação")).toBeInTheDocument();
    expect(within(nova).queryByRole("link")).not.toBeInTheDocument();
    expect(within(nova).getByRole("button", { name: "Publicar cardápio" })).toBeInTheDocument();
  });

  it("mostra o estado vazio e o formulário de cadastro", () => {
    render(<PlataformaView restaurantes={[]} />);
    expect(screen.getByText("Crie um restaurante para começar.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toBeRequired();
    expect(screen.getByLabelText("Endereço do cardápio")).toBeRequired();
    expect(screen.getByRole("group", { name: "Cores iniciais" })).toBeInTheDocument();
  });

  it("exibe a senha temporária uma vez e a descarta ao fechar", async () => {
    vi.mocked(convidarAdmin).mockResolvedValueOnce({ convite: { email: "dono@casa.test", senhaTemporaria: "senha-provisoria-123" } });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: "dono@casa.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    await waitFor(() => expect(screen.getByText("senha-provisoria-123")).toBeInTheDocument());
    expect(convidarAdmin).toHaveBeenCalledWith("r2", expect.any(FormData));
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("senha-provisoria-123")).not.toBeInTheDocument();
  });

  it("reenvia o convite na linha do restaurante e descarta a nova senha ao fechar", async () => {
    const email = "dono@casa.test";
    vi.mocked(convidarAdmin)
      .mockResolvedValueOnce({ convite: { email, senhaTemporaria: "primeira-provisoria" } })
      .mockResolvedValueOnce({ convite: { email, senhaTemporaria: "nova-provisoria", reemitido: true } });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    expect(screen.getByText(/reenvie o convite para o mesmo e-mail/)).toBeInTheDocument();
    for (const senha of ["primeira-provisoria", "nova-provisoria"]) {
      fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: email } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
      expect(await screen.findByText(senha)).toBeInTheDocument();
    }
    expect(screen.getByRole("status")).toHaveTextContent(`Nova senha provisória gerada para ${email}.`);
    expect(screen.queryByText("primeira-provisoria")).not.toBeInTheDocument();
    expect(vi.mocked(convidarAdmin).mock.calls.map(([id, dados]) => [id, dados.get("email")]))
      .toEqual([["r2", email], ["r2", email]]);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("nova-provisoria")).not.toBeInTheDocument();
  });

  it("mostra o erro do convite", async () => {
    vi.mocked(convidarAdmin).mockResolvedValueOnce({ erro: "Esse administrador já ativou a senha. O convite não pode redefini-la." });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: "x@y.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Esse administrador já ativou a senha.");
  });
});
