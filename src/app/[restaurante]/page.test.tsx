import { describe, expect, it, vi } from "vitest";
import { listarCategorias, listarProdutos, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { RESTAURANTES_DEMO } from "@/features/cardapio/services/dados-demo";
import CardapioPage from "./page";

vi.mock("@/features/cardapio/services/cardapio-service", () => ({
  listarCategorias: vi.fn(async () => []),
  listarProdutos: vi.fn(async () => []),
  obterRestaurante: vi.fn(),
}));

describe("página pública do cardápio", () => {
  it("consulta as três fontes sem esperar a identidade do restaurante", async () => {
    const { promise, resolve } = Promise.withResolvers<(typeof RESTAURANTES_DEMO)[number]>();
    vi.mocked(obterRestaurante).mockReturnValueOnce(promise);
    const pagina = CardapioPage({ params: Promise.resolve({ restaurante: "demo" }) });
    await vi.waitFor(() => {
      expect(obterRestaurante).toHaveBeenCalledWith("demo");
      expect(listarCategorias).toHaveBeenCalledWith("demo");
      expect(listarProdutos).toHaveBeenCalledWith("demo");
    });
    resolve(RESTAURANTES_DEMO[0]);
    await expect(pagina).resolves.toBeDefined();
  });
});
