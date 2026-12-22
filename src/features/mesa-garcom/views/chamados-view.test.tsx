import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChamadoAberto } from "../models/chamados";
import { INTERVALO_FILA_MS, useFilaChamados } from "../view-models/use-fila-chamados";
import { ChamadosView } from "./chamados-view";

const acoes = vi.hoisted(() => ({
  consultarChamados: vi.fn(),
  configurarMesas: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => undefined),
  concluirChamado: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => true),
}));
vi.mock("../services/acoes-chamados", () => acoes);

const minuto = 60_000;
const fila: ChamadoAberto[] = [
  { id: "a", mesa: 3, motivo: "garcom", criado: 0 },
  { id: "b", mesa: 8, motivo: "conta", criado: 4 * minuto },
];

/** Resposta do servidor com a fila dada. */
const resposta = (chamados: ChamadoAberto[]) => ({ configuracao: { quantidade: 12, habilitado: true }, chamados });

/** Simula a aba ficando oculta ou visível. */
function definirOculta(oculta: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => oculta });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  acoes.consultarChamados.mockResolvedValue(resposta(fila));
});

afterEach(() => {
  definirOculta(false);
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("ChamadosView", () => {
  /** Renderiza a seção com a fila e um relógio 5 min depois do primeiro chamado. */
  function renderizar(extra: Partial<Parameters<typeof ChamadosView>[0]> = {}) {
    const recarregar = vi.fn();
    render(<ChamadosView slug="demo" configuracao={{ quantidade: 12, habilitado: true }} chamados={fila}
      agora={5 * minuto} falhou={false} recarregar={recarregar} {...extra} />);
    return recarregar;
  }

  it("lista os abertos do mais antigo ao mais novo, com motivo e tempo de espera", () => {
    renderizar();
    const itens = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(itens[0]).toHaveTextContent("Mesa 3");
    expect(itens[0]).toHaveTextContent("Chamar o garçom · Há 5 min");
    expect(itens[1]).toHaveTextContent("Mesa 8");
    expect(itens[1]).toHaveTextContent("Pedir a conta · Há 1 min");
    expect(screen.getByText("2 chamados abertos.")).toBeInTheDocument();
  });

  it("Atendido tira o chamado da fila, anuncia e pede nova leitura", async () => {
    const recarregar = renderizar();
    fireEvent.click(screen.getByRole("button", { name: "Atendido: mesa 3, Chamar o garçom" }));
    expect(await screen.findByText("Chamado atendido.")).toBeInTheDocument();
    expect(acoes.concluirChamado).toHaveBeenCalledWith("demo", "a");
    expect(screen.queryByText("Mesa 3")).not.toBeInTheDocument();
    expect(screen.getByText("1 chamado aberto.")).toBeInTheDocument();
    expect(recarregar).toHaveBeenCalled();
  });

  it("avisa quando o chamado já tinha saído da fila ou quando a ação falha", async () => {
    acoes.concluirChamado.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("rede"));
    renderizar();
    fireEvent.click(screen.getByRole("button", { name: "Atendido: mesa 3, Chamar o garçom" }));
    expect(await screen.findByText("O chamado já saiu da fila.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atendido: mesa 8, Pedir a conta" }));
    expect(await screen.findByText("Não foi possível atender o chamado. Tente novamente.")).toBeInTheDocument();
    expect(screen.getByText("Mesa 8")).toBeInTheDocument();
  });

  it("mostra a fila vazia e o aviso de falha na leitura", () => {
    renderizar({ chamados: [], falhou: true });
    expect(screen.getByText("Nenhuma mesa está aguardando atendimento.")).toBeInTheDocument();
    expect(screen.getByText("A fila não foi atualizada. Tentando novamente.")).toBeInTheDocument();
  });

  it("salva a quantidade de mesas e a opção de chamados", async () => {
    const recarregar = renderizar();
    fireEvent.change(screen.getByLabelText("Quantidade de mesas"), { target: { value: "20" } });
    fireEvent.click(screen.getByLabelText("Permitir chamados no cardápio"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar configuração" }));
    expect(await screen.findByText("Configuração salva.")).toBeInTheDocument();
    expect(acoes.configurarMesas).toHaveBeenCalledWith("demo", { quantidade: 20, habilitado: false });
    expect(recarregar).toHaveBeenCalled();
  });

  it("recusa quantidade inválida sem chamar o servidor e mostra falha ao salvar", async () => {
    renderizar();
    const campo = screen.getByLabelText("Quantidade de mesas");
    fireEvent.change(campo, { target: { value: "1000" } });
    fireEvent.submit(campo.closest("form")!);
    expect(await screen.findByText("Informe de 1 a 999 mesas.")).toBeInTheDocument();
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(acoes.configurarMesas).not.toHaveBeenCalled();
    acoes.configurarMesas.mockRejectedValueOnce(new Error("rede"));
    fireEvent.change(campo, { target: { value: "5" } });
    fireEvent.submit(campo.closest("form")!);
    expect(await screen.findByText("Não foi possível salvar a configuração.")).toBeInTheDocument();
  });
});

describe("useFilaChamados", () => {
  it("lê a fila, repete a cada intervalo e anuncia só os chamados novos", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    acoes.consultarChamados.mockResolvedValueOnce(resposta([fila[0]]));
    const { result } = renderHook(() => useFilaChamados("demo"));
    await waitFor(() => expect(result.current.snapshot?.dados.chamados).toHaveLength(1));
    expect(result.current.anuncio).toBe("");
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_FILA_MS); });
    await waitFor(() => expect(result.current.snapshot?.dados.chamados).toHaveLength(2));
    expect(result.current.anuncio).toBe("Novo chamado: mesa 8, Pedir a conta.");
    expect(acoes.consultarChamados).toHaveBeenCalledWith("demo");
  });

  it("pausa com a aba oculta e volta a ler quando ela reaparece", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result } = renderHook(() => useFilaChamados("demo"));
    await waitFor(() => expect(result.current.snapshot).toBeDefined());
    definirOculta(true);
    const chamadas = acoes.consultarChamados.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_FILA_MS * 3); });
    expect(acoes.consultarChamados).toHaveBeenCalledTimes(chamadas);
    act(() => definirOculta(false));
    await waitFor(() => expect(acoes.consultarChamados).toHaveBeenCalledTimes(chamadas + 1));
  });

  it("marca a falha, recupera na leitura seguinte e recarrega sob pedido", async () => {
    acoes.consultarChamados.mockRejectedValueOnce(new Error("rede"));
    const { result } = renderHook(() => useFilaChamados("demo"));
    await waitFor(() => expect(result.current.falhou).toBe(true));
    act(() => result.current.recarregar());
    await waitFor(() => expect(result.current.falhou).toBe(false));
    expect(result.current.snapshot?.dados.chamados).toHaveLength(2);
  });

  it("ao trocar de restaurante, não anuncia a fila do novo como novidade", async () => {
    const { result, rerender } = renderHook(({ slug }) => useFilaChamados(slug), { initialProps: { slug: "demo" } });
    await waitFor(() => expect(result.current.snapshot).toBeDefined());
    acoes.consultarChamados.mockResolvedValue(resposta([{ id: "z", mesa: 1, motivo: "garcom", criado: 0 }]));
    rerender({ slug: "outro" });
    await waitFor(() => expect(result.current.snapshot?.dados.chamados[0].id).toBe("z"));
    expect(result.current.anuncio).toBe("");
  });
});
