import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useRascunhoProduto } from "./use-rascunho-produto";

afterEach(() => vi.restoreAllMocks());

/** Dispara a saída da aba e indica se o evento foi cancelado. */
function sairDaAba() {
  return !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
}

it("só protege a saída após mudança e libera depois de salvar, descartar ou desmontar", () => {
  const { result, unmount } = renderHook(useRascunhoProduto);
  expect(sairDaAba()).toBe(false);
  act(result.current.marcarAlterado);
  expect(sairDaAba()).toBe(true);
  act(result.current.limparRascunho);
  expect(sairDaAba()).toBe(false);
  act(result.current.marcarAlterado);
  unmount();
  expect(sairDaAba()).toBe(false);
});

it("só pede confirmação quando há alterações e cancela apenas quando o usuário recusa", () => {
  const confirmar = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const evento = { preventDefault: vi.fn() };
  const { result } = renderHook(useRascunhoProduto);
  result.current.protegerSaida(evento);
  expect(confirmar).not.toHaveBeenCalled();
  expect(evento.preventDefault).not.toHaveBeenCalled();
  act(result.current.marcarAlterado);
  result.current.protegerSaida(evento);
  expect(confirmar).toHaveBeenCalledWith("Há alterações não salvas no produto. Deseja sair mesmo assim?");
  expect(evento.preventDefault).toHaveBeenCalledOnce();
  result.current.protegerSaida(evento);
  expect(confirmar).toHaveBeenCalledTimes(2);
  expect(evento.preventDefault).toHaveBeenCalledOnce();
});
