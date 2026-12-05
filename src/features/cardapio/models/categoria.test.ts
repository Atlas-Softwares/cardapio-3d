import { describe, expect, it } from "vitest";

import { ancoraDaCategoria, ordenarCategorias, type Categoria } from "./categoria";

/** Cria uma categoria de teste com o mínimo necessário. */
function categoria(slug: string, ordem: number): Categoria {
  return { id: slug, restauranteSlug: "r", slug, nome: slug, ordem };
}

describe("categoria", () => {
  it("ordena pela posição sem alterar a lista original", () => {
    const lista = [categoria("b", 2), categoria("a", 1), categoria("c", 3)];
    expect(ordenarCategorias(lista).map((c) => c.slug)).toEqual(["a", "b", "c"]);
    expect(lista.map((c) => c.slug)).toEqual(["b", "a", "c"]);
  });

  it("gera o id da âncora", () => {
    expect(ancoraDaCategoria("bebidas")).toBe("categoria-bebidas");
  });
});
