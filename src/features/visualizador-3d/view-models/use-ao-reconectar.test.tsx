import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useAoReconectar } from "./use-ao-reconectar";

it("chama a ação mais recente uma vez quando a internet volta, só enquanto ativo", () => {
  const primeira = vi.fn();
  const segunda = vi.fn();
  const { rerender, unmount } = renderHook(({ ativo, acao }) => useAoReconectar(ativo, acao), {
    initialProps: { ativo: false, acao: primeira },
  });
  window.dispatchEvent(new Event("online"));
  expect(primeira).not.toHaveBeenCalled();

  rerender({ ativo: true, acao: segunda });
  window.dispatchEvent(new Event("online"));
  window.dispatchEvent(new Event("online"));
  expect(primeira).not.toHaveBeenCalled();
  expect(segunda).toHaveBeenCalledOnce();

  rerender({ ativo: false, acao: segunda });
  rerender({ ativo: true, acao: segunda });
  unmount();
  window.dispatchEvent(new Event("online"));
  expect(segunda).toHaveBeenCalledOnce();
});
