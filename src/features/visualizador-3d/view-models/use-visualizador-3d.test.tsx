import { act, renderHook, waitFor } from "@testing-library/react";
import type { ModelViewerElement } from "@google/model-viewer";
import { expect, it, vi } from "vitest";
import { useVisualizador3D } from "./use-visualizador-3d";

const { importar } = vi.hoisted(() => ({ importar: vi.fn() }));
vi.mock("@google/model-viewer", () => {
  importar();
  return {};
});

it("carrega sob demanda e acompanha progresso, conclusão e falha de AR", async () => {
  const { result } = renderHook(() => useVisualizador3D("/prato.glb", true));
  const elemento = document.createElement("model-viewer");
  Object.defineProperty(elemento, "canActivateAR", { value: true });
  result.current.elementoRef.current = elemento as ModelViewerElement;

  expect(result.current.carga).toBe("capa");
  expect(importar).toHaveBeenCalledTimes(0);
  expect(elemento).not.toHaveAttribute("src");
  act(() => result.current.carregar());
  expect(result.current.carga).toBe("carregando");
  await waitFor(() => expect(elemento).toHaveAttribute("src", "/prato.glb"));
  expect(importar).toHaveBeenCalledOnce();

  act(() => {
    elemento.dispatchEvent(new CustomEvent("progress", { detail: { totalProgress: 0.42, reason: "model-load" } }));
  });
  expect(result.current.percentual).toBe(42);
  act(() => { elemento.dispatchEvent(new Event("load")); });
  expect(result.current.carga).toBe("pronto");
  expect(result.current.ar).toBe("disponivel");

  act(() => {
    elemento.dispatchEvent(new CustomEvent("ar-status", { detail: { status: "failed" } }));
  });
  expect(result.current.ar).toBe("ar-falhou");
  expect(result.current.carga).toBe("pronto");
});

it("encerra a consulta cinco segundos após a carga e preserva o aviso de AR indisponível", async () => {
  vi.useFakeTimers();
  try {
    const { result } = renderHook(() => useVisualizador3D("/prato.glb", true));
    const elemento = document.createElement("model-viewer");
    const consultarSuporte = vi.fn(() => false);
    Object.defineProperty(elemento, "canActivateAR", { get: consultarSuporte });
    result.current.elementoRef.current = elemento as ModelViewerElement;

    await act(async () => {
      result.current.carregar();
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    expect(elemento).toHaveAttribute("src", "/prato.glb");

    act(() => { vi.advanceTimersByTime(6000); });
    act(() => { elemento.dispatchEvent(new Event("load")); });
    expect(result.current.ar).toBe("ar-indisponivel");

    consultarSuporte.mockClear();
    act(() => { vi.advanceTimersByTime(4750); });
    expect(consultarSuporte).toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(250); });

    consultarSuporte.mockClear();
    consultarSuporte.mockReturnValue(true);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(consultarSuporte).not.toHaveBeenCalled();
    expect(result.current.ar).toBe("ar-indisponivel");
    expect(result.current.carga).toBe("pronto");
  } finally {
    vi.useRealTimers();
  }
});

it("ignora progresso de outras operações e tenta novamente preservando o fragmento existente", async () => {
  const { result } = renderHook(() => useVisualizador3D("/prato.glb#origem", false));
  const elemento = document.createElement("model-viewer");
  const abrir = vi.fn();
  Object.assign(elemento, { canActivateAR: true, activateAR: abrir });
  result.current.elementoRef.current = elemento as ModelViewerElement;
  act(() => result.current.carregar());
  await waitFor(() => expect(elemento).toHaveAttribute("src", "/prato.glb#origem"));
  act(() => {
    elemento.dispatchEvent(new CustomEvent("progress", { detail: { totalProgress: 0.8 } }));
    elemento.dispatchEvent(new CustomEvent("progress", { detail: { totalProgress: 0.2, reason: "environment-update" } }));
    result.current.abrirAr();
  });
  expect(result.current.percentual).toBe(80);
  expect(abrir).not.toHaveBeenCalled();
  act(() => {
    elemento.dispatchEvent(new Event("error"));
    result.current.carregar();
  });
  await waitFor(() => expect(elemento.getAttribute("src")).toMatch(/^\/prato\.glb#origem&tentativa-3d=\d+$/));
});

it("preserva o 3D quando a ativação rejeita a conversão para AR", async () => {
  const { result } = renderHook(() => useVisualizador3D("/prato.glb", true));
  const elemento = document.createElement("model-viewer");
  const abrir = vi.fn().mockRejectedValue(new Error("conversão falhou"));
  Object.assign(elemento, { canActivateAR: true, activateAR: abrir });
  result.current.elementoRef.current = elemento as ModelViewerElement;
  act(() => result.current.carregar());
  await waitFor(() => expect(elemento).toHaveAttribute("src", "/prato.glb"));
  act(() => elemento.dispatchEvent(new Event("load")));
  await act(async () => result.current.abrirAr());
  expect(abrir).toHaveBeenCalledOnce();
  expect(result.current).toMatchObject({ carga: "pronto", ar: "ar-falhou" });
});

/** Liga o hook a um elemento falso, toca em carregar e espera o src com relógio falso. */
async function carregarComRelogioFalso() {
  const { result } = renderHook(() => useVisualizador3D("/prato.glb", false));
  const elemento = document.createElement("model-viewer");
  result.current.elementoRef.current = elemento as ModelViewerElement;
  await act(async () => {
    result.current.carregar();
  });
  await act(async () => {
    await vi.dynamicImportSettled();
  });
  expect(elemento).toHaveAttribute("src", "/prato.glb");
  return { result, elemento };
}

/** Evento de progresso da carga do modelo. */
const progresso = (fracao: number) =>
  new CustomEvent("progress", { detail: { totalProgress: fracao, reason: "model-load" } });

it("desiste após 30 s sem progresso, conta de novo a cada avanço e ignora eventos atrasados", async () => {
  vi.useFakeTimers();
  try {
    const { result, elemento } = await carregarComRelogioFalso();
    act(() => { vi.advanceTimersByTime(29_000); });
    act(() => { elemento.dispatchEvent(progresso(0.5)); });
    act(() => { vi.advanceTimersByTime(29_000); });
    expect(result.current.carga).toBe("carregando");

    act(() => { vi.advanceTimersByTime(1_000); });
    expect(result.current).toMatchObject({ carga: "erro", motivoFalha: "lento", percentual: 50 });

    act(() => {
      elemento.dispatchEvent(progresso(0.9));
      elemento.dispatchEvent(new Event("load"));
    });
    expect(result.current).toMatchObject({ carga: "erro", percentual: 50 });

    await act(async () => {
      result.current.carregar();
    });
    expect(result.current).toMatchObject({ carga: "carregando", motivoFalha: null, percentual: 0 });
  } finally {
    vi.useRealTimers();
  }
});

it("não desiste depois do load e mostra no máximo 99% enquanto carrega", async () => {
  vi.useFakeTimers();
  try {
    const { result, elemento } = await carregarComRelogioFalso();
    act(() => { elemento.dispatchEvent(progresso(1)); });
    expect(result.current.percentual).toBe(99);
    act(() => { elemento.dispatchEvent(new Event("load")); });
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(result.current.carga).toBe("pronto");
    expect(result.current.motivoFalha).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("sem conexão, a falha é 'sem-internet'", async () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  try {
    const { result } = renderHook(() => useVisualizador3D("/prato.glb", false));
    const elemento = document.createElement("model-viewer");
    result.current.elementoRef.current = elemento as ModelViewerElement;
    act(() => result.current.carregar());
    await waitFor(() => expect(elemento).toHaveAttribute("src", "/prato.glb"));
    act(() => { elemento.dispatchEvent(new Event("error")); });
    expect(result.current).toMatchObject({ carga: "erro", motivoFalha: "sem-internet" });
  } finally {
    online.mockRestore();
  }
});
