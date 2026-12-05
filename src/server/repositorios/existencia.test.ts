// @vitest-environment node

import "server-only";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, produtos, restaurantes } from "../db/schema";
import { produtoPublicadoExiste } from "./existencia";

/** Popula o PGlite em memória com um restaurante publicado e um oculto. */
beforeAll(async () => {
  const banco = await obterBanco();
  const identidade = { nome: "Casa", logoUrl: "/logo.svg", tema: TEMA_PADRAO, avaliacaoGoogleUrl: null };
  const [a, b] = await banco.insert(restaurantes).values([
    { ...identidade, slug: "casa-a", publicado: true },
    { ...identidade, slug: "casa-oculta", publicado: false },
  ]).returning();
  const [catA, oculta, catB] = await banco.insert(categorias).values([
    { restauranteId: a.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: a.id, slug: "oculta", nome: "Oculta" },
    { restauranteId: b.id, slug: "pratos", nome: "Pratos", publicado: true },
  ]).returning();
  const base = { nome: "Prato", descricao: "", precoCentavos: 100, fotoUrl: "/foto.png" };
  await banco.insert(produtos).values([
    { ...base, restauranteId: a.id, categoriaId: catA.id, slug: "prato", publicado: true },
    { ...base, restauranteId: a.id, categoriaId: catA.id, slug: "rascunho" },
    { ...base, restauranteId: a.id, categoriaId: oculta.id, slug: "na-categoria-oculta", publicado: true },
    { ...base, restauranteId: b.id, categoriaId: catB.id, slug: "do-oculto", publicado: true },
  ]);
});

afterAll(async () => {
  await fecharBanco();
});

describe("produtoPublicadoExiste", () => {
  it("encontra o produto publicado do restaurante", async () => {
    expect(await produtoPublicadoExiste("casa-a", "prato")).toBe(true);
  });

  it("segue as regras de visibilidade do cardápio público", async () => {
    expect(await produtoPublicadoExiste("casa-a", "nao-existe")).toBe(false);
    expect(await produtoPublicadoExiste("casa-a", "rascunho")).toBe(false);
    expect(await produtoPublicadoExiste("casa-a", "na-categoria-oculta")).toBe(false);
    expect(await produtoPublicadoExiste("casa-oculta", "do-oculto")).toBe(false);
  });

  it("não acha produto de um restaurante pelo slug de outro", async () => {
    expect(await produtoPublicadoExiste("casa-oculta", "prato")).toBe(false);
    expect(await produtoPublicadoExiste("nao-existe", "prato")).toBe(false);
  });
});
