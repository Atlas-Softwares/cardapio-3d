import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { convidarAdmin } from "../services/acoes-plataforma";
import { useConvite } from "./use-convite";

vi.mock("../services/acoes-plataforma", () => ({ convidarAdmin: vi.fn() }));

it("descarta a resposta de um convite que foi fechado enquanto aguardava", async () => {
  let concluir!: (resultado: Awaited<ReturnType<typeof convidarAdmin>>) => void;
  vi.mocked(convidarAdmin).mockReturnValueOnce(new Promise((resolve) => { concluir = resolve; }));
  const { result } = renderHook(() => useConvite("restaurante-teste"));
  const dados = new FormData();
  dados.set("email", "admin@example.test");
  act(() => result.current.convidar(dados));
  expect(convidarAdmin).toHaveBeenCalledWith("restaurante-teste", dados);
  expect(result.current.pendente).toBe(true);
  act(() => result.current.dispensar());
  await act(async () => {
    concluir({ convite: { email: "admin@example.test", senhaTemporaria: "senha-de-teste" } });
  });
  expect(result.current.pendente).toBe(false);
  expect(result.current.resultado).toBeUndefined();
});

it("converte a falha de transporte em mensagem para tentar novamente", async () => {
  vi.mocked(convidarAdmin).mockRejectedValueOnce(new Error("erro interno de teste"));
  const { result } = renderHook(() => useConvite("restaurante-teste"));
  await act(async () => result.current.convidar(new FormData()));
  expect(result.current.resultado).toEqual({ erro: "Não foi possível enviar o convite. Tente novamente." });
});
