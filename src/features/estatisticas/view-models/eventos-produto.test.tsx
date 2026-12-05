import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHAVE_COMO_FUNCIONA_AR } from "@/features/visualizador-3d/models/como-funciona-ar";
import { modelosDemonstrativos } from "@/features/visualizador-3d/services/modelos-demonstrativos";
import { Visualizador3D } from "@/features/visualizador-3d/views/visualizador-3d";
import { EventoDeVista } from "../views/evento-de-vista";
import { useEventoProduto } from "./use-eventos-produto";

vi.mock("@google/model-viewer", () => ({}));
const envio = vi.hoisted(() => ({ enviarEvento: vi.fn() }));
vi.mock("../services/enviar-evento", () => envio);

const { modelo, nome } = modelosDemonstrativos[0];
const contexto = { restaurante: "demo", produto: "abacate-demonstrativo" };

beforeEach(() => {
  localStorage.clear();
  envio.enviarEvento.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("disparo dos eventos do prato", () => {
  it("a página do produto conta a vista uma vez ao montar", () => {
    const { rerender } = render(<EventoDeVista contexto={contexto} />);
    rerender(<EventoDeVista contexto={{ ...contexto }} />);
    expect(envio.enviarEvento).toHaveBeenCalledOnce();
    expect(envio.enviarEvento).toHaveBeenCalledWith({ ...contexto, tipo: "ver-produto" });
  });

  it("'Girar em 3D' e 'Ver na minha mesa' contam aberturas do prato", async () => {
    localStorage.setItem(CHAVE_COMO_FUNCIONA_AR, "1");
    const { container } = render(<Visualizador3D modelo={modelo} nome={nome} contextoEvento={contexto} />);
    fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
    expect(envio.enviarEvento).toHaveBeenLastCalledWith({ ...contexto, tipo: "abrir-3d" });
    const elemento = container.querySelector("model-viewer")!;
    await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));
    Object.defineProperties(elemento, { canActivateAR: { value: true }, activateAR: { value: vi.fn().mockResolvedValue(undefined) } });
    fireEvent.load(elemento);
    fireEvent.click(screen.getByRole("button", { name: /Ver na minha mesa/ }));
    expect(envio.enviarEvento).toHaveBeenLastCalledWith({ ...contexto, tipo: "abrir-ar" });
  });

  it("falha ao abrir a câmera é contada como diagnóstico", async () => {
    localStorage.setItem(CHAVE_COMO_FUNCIONA_AR, "1");
    const { container } = render(<Visualizador3D modelo={modelo} nome={nome} contextoEvento={contexto} />);
    fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
    const elemento = container.querySelector("model-viewer")!;
    await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));
    Object.defineProperties(elemento, { canActivateAR: { value: true }, activateAR: { value: vi.fn().mockRejectedValue(new Error("x")) } });
    fireEvent.load(elemento);
    fireEvent.click(screen.getByRole("button", { name: /Ver na minha mesa/ }));
    await waitFor(() => expect(envio.enviarEvento).toHaveBeenLastCalledWith({ ...contexto, tipo: "ar-falhou" }));
  });

  it("prévias sem contexto (painel, demonstração) não enviam nada", () => {
    render(<Visualizador3D modelo={modelo} nome={nome} />);
    fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
    expect(envio.enviarEvento).not.toHaveBeenCalled();
  });
});

describe("useEventoProduto", () => {
  it("espera o suporte tardio antes de contar AR indisponível", () => {
    vi.useFakeTimers();
    renderHook(() => useEventoProduto(contexto, "ar-indisponivel"));
    act(() => vi.advanceTimersByTime(5_000));
    expect(envio.enviarEvento).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(250));
    expect(envio.enviarEvento).toHaveBeenCalledWith({ ...contexto, tipo: "ar-indisponivel" });
  });

  it("cancela a contagem se o suporte chegar antes (o aviso some)", () => {
    vi.useFakeTimers();
    const { rerender } = renderHook(({ tipo }) => useEventoProduto(contexto, tipo), {
      initialProps: { tipo: "ar-indisponivel" as "ar-indisponivel" | undefined },
    });
    act(() => vi.advanceTimersByTime(3_000));
    rerender({ tipo: undefined });
    act(() => vi.advanceTimersByTime(10_000));
    expect(envio.enviarEvento).not.toHaveBeenCalled();
  });

  it("sem contexto ou sem tipo, não envia", () => {
    renderHook(() => useEventoProduto(undefined, "ver-produto"));
    renderHook(() => useEventoProduto(contexto, undefined));
    expect(envio.enviarEvento).not.toHaveBeenCalled();
  });
});
