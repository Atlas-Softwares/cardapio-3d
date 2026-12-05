import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useConfirmacao } from "./use-confirmacao";

it("dispensa a confirmação anterior quando outra é aberta e resolve a atual uma vez", async () => {
  const { result } = renderHook(useConfirmacao);
  const pedido = { titulo: "Excluir categoria?", texto: "Ela sai do cardápio.", confirmar: "Excluir" };
  const substituto = { ...pedido, titulo: "Excluir produto?" };
  let anterior!: Promise<boolean>;
  let atual!: Promise<boolean>;
  act(() => {
    anterior = result.current.confirmar(pedido);
    atual = result.current.confirmar(substituto);
  });
  expect(result.current.pedido).toEqual(substituto);
  await expect(anterior).resolves.toBe(false);
  act(() => {
    result.current.responder(true);
    result.current.responder(false);
  });
  await expect(atual).resolves.toBe(true);
  expect(result.current.pedido).toBeNull();
});
