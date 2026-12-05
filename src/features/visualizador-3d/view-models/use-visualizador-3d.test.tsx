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
