import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setUrl } from "@/test/navigation-mock";
import { MesaNoCardapio } from "./mesa-no-cardapio";

const acoes = vi.hoisted(() => ({
  consultarMesa: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => true),
  enviarChamado: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ tipo: "enviado" })),
}));
vi.mock("../services/acoes-chamados", () => acoes);

beforeEach(() => {
  sessionStorage.clear();
  acoes.consultarMesa.mockResolvedValue(true);
  acoes.enviarChamado.mockResolvedValue({ tipo: "enviado" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

/** Token do QR impresso (o servidor confere; aqui as ações são simuladas). */
const TOKEN = "AbCdEfGhIjKlMnOpQrSt_-";

/** Abre a folha e escolhe uma opção. */
async function chamar(opcao: "Chamar o garçom" | "Pedir a conta") {
  fireEvent.click(await screen.findByRole("button", { name: "Chamar garçom" }));
  fireEvent.click(screen.getByRole("button", { name: opcao }));
}

describe("MesaNoCardapio", () => {
  it("sem mesa na URL nem na aba, não mostra nada nem consulta o servidor", () => {
    setUrl("/demo");
    const { container } = render(<MesaNoCardapio slug="demo" />);
    expect(container).toBeEmptyDOMElement();
    expect(acoes.consultarMesa).not.toHaveBeenCalled();
  });

  it("com ?mesa e ?t do QR, guarda os dois na aba e mostra a mesa e o botão", async () => {
    setUrl("/demo", `mesa=7&t=${TOKEN}`);
    render(<MesaNoCardapio slug="demo" />);
    expect(await screen.findByText("Mesa 7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chamar garçom" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(JSON.parse(sessionStorage.getItem("cardapio:mesa:demo")!)).toEqual({ mesa: 7, token: TOKEN });
    expect(acoes.consultarMesa).toHaveBeenCalledWith("demo", 7, TOKEN);
  });

  it("sem parâmetro, recupera a mesa e o token guardados na aba para o mesmo restaurante", async () => {
    sessionStorage.setItem("cardapio:mesa:demo", JSON.stringify({ mesa: 3, token: TOKEN }));
    setUrl("/demo/prato");
    render(<MesaNoCardapio slug="demo" />);
    expect(await screen.findByText("Mesa 3")).toBeInTheDocument();
    expect(acoes.consultarMesa).toHaveBeenCalledWith("demo", 3, TOKEN);
  });

  it("link antigo (sem t) e mesa guardada no formato antigo seguem sem token para o servidor recusar", async () => {
    acoes.consultarMesa.mockResolvedValue(false);
    setUrl("/demo", "mesa=4");
    const { unmount } = render(<MesaNoCardapio slug="demo" />);
    expect(await screen.findByText("Mesa 4")).toBeInTheDocument();
    expect(acoes.consultarMesa).toHaveBeenLastCalledWith("demo", 4, "");
    expect(screen.queryByRole("button", { name: /garçom/ })).not.toBeInTheDocument();
    unmount();
    for (const guardado of ["3", JSON.stringify({ mesa: 3, token: 9 })]) {
      sessionStorage.setItem("cardapio:mesa:demo", guardado);
      setUrl("/demo/prato");
      const tela = render(<MesaNoCardapio slug="demo" />);
      expect(await screen.findByText("Mesa 3")).toBeInTheDocument();
      expect(acoes.consultarMesa).toHaveBeenLastCalledWith("demo", 3, "");
      tela.unmount();
    }
    // Valor corrompido ou mesa inválida guardada: nenhuma mesa.
    for (const guardado of ["{quebrado", JSON.stringify({ mesa: 0, token: TOKEN })]) {
      sessionStorage.setItem("cardapio:mesa:demo", guardado);
      const { container, unmount: desmontar } = render(<MesaNoCardapio slug="demo" />);
      expect(container).toBeEmptyDOMElement();
      desmontar();
    }
    expect(acoes.consultarMesa).toHaveBeenCalledTimes(3);
  });

  it("mesa inválida na URL apaga a guardada e não mostra nada", async () => {
    sessionStorage.setItem("cardapio:mesa:demo", "3");
    setUrl("/demo", "mesa=abc");
    const { container } = render(<MesaNoCardapio slug="demo" />);
    await waitFor(() => expect(sessionStorage.getItem("cardapio:mesa:demo")).toBeNull());
    expect(container).toBeEmptyDOMElement();
  });

  it("com a função desligada, mostra só a mesa, sem o botão", async () => {
    acoes.consultarMesa.mockResolvedValue(false);
    setUrl("/demo", `mesa=2&t=${TOKEN}`);
    render(<MesaNoCardapio slug="demo" />);
    expect(await screen.findByText("Mesa 2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /garçom/ })).not.toBeInTheDocument();
  });

  it("envia o chamado, confirma e trava o botão por 60 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    render(<MesaNoCardapio slug="demo" />);
    await chamar("Chamar o garçom");
    expect(await screen.findByText("A equipe foi avisada.")).toBeInTheDocument();
    expect(acoes.enviarChamado).toHaveBeenCalledWith("demo", 5, "garcom", TOKEN);
    const travado = screen.getByRole("button", { name: /Aguarde 60s para chamar o garçom/ });
    expect(travado).toHaveAttribute("aria-disabled", "true");
    // Travado, o toque não abre a folha.
    fireEvent.click(travado);
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
    await act(async () => { await vi.advanceTimersByTimeAsync(61_000); });
    expect(screen.getByRole("button", { name: "Chamar garçom" })).toHaveAttribute("aria-disabled", "false");
  });

  it("pedido repetido ou cedo demais usa a espera do servidor", async () => {
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    acoes.enviarChamado.mockResolvedValueOnce({ tipo: "aberto", espera: 30_000 });
    render(<MesaNoCardapio slug="demo" />);
    await chamar("Pedir a conta");
    expect(await screen.findByText("A equipe já tem esse pedido.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Aguarde 30s/ })).toBeInTheDocument();
  });

  it("aguarde do servidor avisa para esperar", async () => {
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    acoes.enviarChamado.mockResolvedValueOnce({ tipo: "aguarde", espera: 10_000 });
    render(<MesaNoCardapio slug="demo" />);
    await chamar("Chamar o garçom");
    expect(await screen.findByText("Aguarde antes de fazer outro chamado.")).toBeInTheDocument();
  });

  it("restaurante que desligou a função avisa e bloqueia o botão", async () => {
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    acoes.enviarChamado.mockResolvedValueOnce({ tipo: "indisponivel" });
    render(<MesaNoCardapio slug="demo" />);
    await chamar("Chamar o garçom");
    expect(await screen.findByRole("alert", { name: "" })).toHaveTextContent("Os chamados estão indisponíveis para esta mesa.");
    expect(screen.getByRole("button", { name: "Chamar garçom" })).toHaveAttribute("aria-disabled", "true");
  });

  it("falha de rede mantém a folha aberta com o erro e permite tentar de novo", async () => {
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    acoes.enviarChamado.mockRejectedValueOnce(new Error("rede"));
    render(<MesaNoCardapio slug="demo" />);
    await chamar("Chamar o garçom");
    expect(await screen.findByText("Não foi possível enviar. Tente novamente.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    fireEvent.click(screen.getByRole("button", { name: "Chamar o garçom" }));
    expect(await screen.findByText("A equipe foi avisada.")).toBeInTheDocument();
  });

  it("Fechar e Esc fecham a folha e devolvem o foco ao botão", async () => {
    setUrl("/demo", `mesa=5&t=${TOKEN}`);
    render(<MesaNoCardapio slug="demo" />);
    const botao = await screen.findByRole("button", { name: "Chamar garçom" });
    fireEvent.click(botao);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
    expect(botao).toHaveFocus();
    fireEvent.click(botao);
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
    // Toque no fundo (o próprio dialog) também fecha.
    fireEvent.click(botao);
    fireEvent.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
  });
});
