import { act, renderHook } from "@testing-library/react";
import type { PointerEvent } from "react";
import { preload } from "react-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAnteciparGlb } from "./use-antecipar-glb";

vi.mock("react-dom", async (importar) => ({ ...await importar<typeof import("react-dom")>(), preload: vi.fn() }));

const arquivo = "/modelos/cantina/prato.glb";

/** Evento mínimo para exercitar os handlers devolvidos pelo hook. */
function ponteiro(pointerType: "mouse" | "touch") {
  return { pointerType } as PointerEvent<HTMLButtonElement>;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("antecipa o GLB depois de 120 ms no mouse e 180 ms no toque", () => {
  const { result } = renderHook(() => useAnteciparGlb(arquivo));
  expect(preload).not.toHaveBeenCalled();
  act(() => result.current.onPointerDown(ponteiro("mouse")));
  vi.advanceTimersByTime(180);
  expect(preload).not.toHaveBeenCalled();

  act(() => result.current.onPointerEnter(ponteiro("mouse")));
  vi.advanceTimersByTime(119);
  expect(preload).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(preload).toHaveBeenCalledWith(arquivo, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "low" });
  expect(preload).toHaveBeenCalledTimes(1);

  act(() => result.current.onPointerDown(ponteiro("touch")));
  vi.advanceTimersByTime(179);
  expect(preload).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(preload).toHaveBeenCalledTimes(2);
});

it("cancela a espera ao rolar, sair, soltar, trocar de URL ou desmontar", () => {
  const { result, rerender, unmount } = renderHook(({ url }) => useAnteciparGlb(url), { initialProps: { url: arquivo } });
  const toque = ponteiro("touch");

  for (const cancelar of [
    () => result.current.onPointerMove(toque),
    () => result.current.onPointerLeave(),
    () => result.current.onPointerCancel(),
    () => result.current.onPointerUp(),
    () => rerender({ url: "/arquivos/outro.glb" }),
    () => unmount(),
  ]) {
    act(() => result.current.onPointerDown(toque));
    cancelar();
    vi.advanceTimersByTime(180);
    expect(preload).not.toHaveBeenCalled();
  }
});

it.each([undefined, "https://outro.test/prato.glb", "/sem-modelo.glb"])("ignora a URL fora do catálogo %s", (url) => {
  const { result } = renderHook(() => useAnteciparGlb(url));
  act(() => result.current.onPointerEnter(ponteiro("mouse")));
  vi.runAllTimers();
  expect(preload).not.toHaveBeenCalled();
});

it("respeita a economia de dados mesmo em URL pública", () => {
  vi.stubGlobal("navigator", Object.create(navigator, { connection: { value: { saveData: true } } }));
  const { result } = renderHook(() => useAnteciparGlb("/arquivos/prato.glb"));
  act(() => result.current.onPointerEnter(ponteiro("mouse")));
  vi.runAllTimers();
  expect(preload).not.toHaveBeenCalled();
});
