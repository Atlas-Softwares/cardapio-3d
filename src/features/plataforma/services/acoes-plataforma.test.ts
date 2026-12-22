import { revalidatePath, updateTag } from "next/cache";
import { expect, it, vi } from "vitest";
import { convidarAdminDaPlataforma, publicarRestauranteDaPlataforma } from "@/server/repositorios/plataforma";
import { alterarPublicacao, convidarAdmin } from "./acoes-plataforma";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/server/repositorios/plataforma", () => ({
  criarRestauranteDaPlataforma: vi.fn(),
  convidarAdminDaPlataforma: vi.fn(),
  publicarRestauranteDaPlataforma: vi.fn(),
}));

it("invalida a lista e o cardápio somente após confirmar a despublicação", async () => {
  vi.mocked(publicarRestauranteDaPlataforma)
    .mockRejectedValueOnce(new Error("Restaurante indisponível."))
    .mockResolvedValueOnce("casa-teste");
  await expect(alterarPublicacao("restaurante-teste", false)).resolves.toEqual({ erro: "Restaurante indisponível." });
  expect(revalidatePath).not.toHaveBeenCalled();
  expect(updateTag).not.toHaveBeenCalled();

  await expect(alterarPublicacao("restaurante-teste", false)).resolves.toEqual({ sucesso: "Cardápio despublicado." });
  expect(publicarRestauranteDaPlataforma).toHaveBeenLastCalledWith("restaurante-teste", false);
  expect(updateTag).toHaveBeenCalledWith("restaurantes");
  expect(updateTag).toHaveBeenCalledWith("restaurante:casa-teste");
  expect(revalidatePath).toHaveBeenCalledWith("/plataforma");
});

it("oculta o erro interno ao convidar", async () => {
  vi.mocked(convidarAdminDaPlataforma).mockRejectedValueOnce(new Error("falha interna do banco"));
  const dados = new FormData();
  dados.set("email", "admin@example.test");
  await expect(convidarAdmin("restaurante-teste", dados)).resolves.toEqual({
    erro: "Não foi possível concluir a operação. Tente novamente.",
  });
  expect(convidarAdminDaPlataforma).toHaveBeenCalledWith("restaurante-teste", "admin@example.test");
});
