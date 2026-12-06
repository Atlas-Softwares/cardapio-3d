import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alterarPublicacao, convidarAdmin, criarRestaurante } from "../services/acoes-plataforma";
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

/**
 * Espera das buscas assíncronas deste arquivo.
 * O padrão do Testing Library (1 s) estourou uma vez no reenvio, na suíte inteira com cobertura
 * e um worker (máquina carregada): cada envio passa por duas transições do React ("Enviando…" e a resposta).
 * 5 s fica bem abaixo do limite de 15 s por teste do vitest.config e não atrasa quando o teste passa.
 */
const espera = { timeout: 5000 };

beforeEach(() => vi.mocked(convidarAdmin).mockReset());

describe("PlataformaView", () => {
  it("lista os restaurantes com o estado de publicação", () => {
    render(<PlataformaView restaurantes={restaurantes} />);
    expect(screen.getByText("2 cadastros")).toBeInTheDocument();
    const [aberta, nova] = screen.getAllByRole("listitem");
    expect(within(aberta).getByText("Publicado")).toBeInTheDocument();
    expect(within(aberta).getByRole("link", { name: "Ver cardápio público de Casa Aberta (/casa-aberta)" })).toHaveAttribute("href", "/casa-aberta");
    expect(within(aberta).getByRole("button", { name: "Despublicar cardápio de Casa Aberta" })).toBeInTheDocument();
    expect(within(nova).getByText("Em preparação")).toBeInTheDocument();
    expect(within(nova).queryByRole("link")).not.toBeInTheDocument();
    expect(within(nova).getByRole("button", { name: "Publicar cardápio de Casa Nova" })).toBeInTheDocument();
    expect(within(nova).getByText("Em preparação")).toHaveClass("bg-status-info-fundo", "text-status-info-texto");
    expect(screen.getByRole("heading", { name: "Plataforma", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Restaurantes", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Casa Nova", level: 3 })).toBeInTheDocument();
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
    const resumo = screen.getByText("Convidar administrador");
    fireEvent.click(resumo);
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: "dono@casa.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    await waitFor(() => expect(screen.getByText("senha-provisoria-123")).toBeInTheDocument(), espera);
    expect(convidarAdmin).toHaveBeenCalledWith("r2", expect.any(FormData));
    expect(screen.getByText("Acesso liberado para dono@casa.test.")).toHaveAttribute("role", "status");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("senha-provisoria-123")).not.toBeInTheDocument();
    expect(resumo).toHaveFocus();
  });

  it("reenvia o convite na linha do restaurante e descarta a nova senha ao fechar", async () => {
    const email = "dono@casa.test";
    vi.mocked(convidarAdmin)
      .mockResolvedValueOnce({ convite: { email, senhaTemporaria: "primeira-provisoria" } })
      .mockResolvedValueOnce({ convite: { email, senhaTemporaria: "nova-provisoria", reemitido: true } });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.click(screen.getByText("Convidar administrador"));
    expect(screen.getByText(/reenvie o convite para o mesmo e-mail/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: email } });
    for (const senha of ["primeira-provisoria", "nova-provisoria"]) {
      // O reenvio usa o e-mail que ficou no campo, sem digitar de novo.
      fireEvent.click(await screen.findByRole("button", { name: "Enviar convite" }, espera));
      expect(await screen.findByText(senha, undefined, espera)).toBeInTheDocument();
      expect(screen.getByLabelText("E-mail do administrador")).toHaveValue(email);
    }
    expect(screen.getByText(`Nova senha provisória gerada para ${email}.`)).toBeInTheDocument();
    expect(screen.queryByText("primeira-provisoria")).not.toBeInTheDocument();
    expect(vi.mocked(convidarAdmin).mock.calls.map(([id, dados]) => [id, dados.get("email")]))
      .toEqual([["r2", email], ["r2", email]]);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByText("nova-provisoria")).not.toBeInTheDocument();
  });

  it("mostra o erro do convite", async () => {
    vi.mocked(convidarAdmin).mockResolvedValueOnce({ erro: "Esse administrador já ativou a senha. O convite não pode redefini-la." });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.click(screen.getByText("Convidar administrador"));
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: "x@y.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    expect(await screen.findByText(/Esse administrador já ativou a senha./, undefined, espera)).toBeInTheDocument();
  });

  it("liga o erro de e-mail inválido ao campo", async () => {
    vi.mocked(convidarAdmin).mockResolvedValueOnce({ erro: "Informe um e-mail válido." });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.click(screen.getByText("Convidar administrador"));
    fireEvent.change(screen.getByLabelText("E-mail do administrador"), { target: { value: "x@y.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    expect(await screen.findByText("Informe um e-mail válido.", undefined, espera)).toHaveAttribute("role", "alert");
    expect(screen.getByLabelText("E-mail do administrador")).toHaveAccessibleDescription("Informe um e-mail válido.");
    expect(screen.getByLabelText("E-mail do administrador")).toBeInvalid();
  });

  it("associa o erro de endereço ao campo e anuncia a publicação", async () => {
    vi.mocked(criarRestaurante).mockResolvedValueOnce({ erro: "Este endereço é reservado." });
    render(<PlataformaView restaurantes={[restaurantes[1]]} />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Casa" } });
    const endereco = screen.getByLabelText("Endereço do cardápio");
    fireEvent.change(endereco, { target: { value: "painel" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar restaurante" }));
    expect(await screen.findByText("Este endereço é reservado.", undefined, espera)).toHaveAttribute("role", "alert");
    expect(endereco).toHaveAccessibleDescription("Este endereço é reservado.");
    expect(endereco).toBeInvalid();
    expect(screen.getByLabelText("Nome")).toBeValid();
    fireEvent.click(screen.getByRole("button", { name: "Publicar cardápio de Casa Nova" }));
    expect(await screen.findByText("Cardápio publicado.", undefined, espera)).toHaveAttribute("role", "status");
    expect(alterarPublicacao).toHaveBeenCalledWith("r2", true, expect.anything(), expect.any(FormData));
  });
});
