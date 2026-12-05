import { describe, expect, it } from "vitest";

import type { Restaurante } from "../models/restaurante";
import { PRODUTOS_DEMO, RESTAURANTES_DEMO } from "../services/dados-demo";
import { encurtarDescricao, LIMITE_DESCRICAO, metadadosProduto, metadadosRestaurante } from "./metadados-view-model";

/** Restaurante de teste sem descrição. */
const semDescricao: Restaurante = {
  slug: "r",
  nome: "Restaurante R",
  logo: "/modelos/r/logo.svg",
  tema: { primaria: "#000000", secundaria: "#ffffff", fundo: "#ffffff", texto: "#000000" },
};

describe("encurtarDescricao", () => {
  it("mantém textos curtos e junta espaços", () => {
    expect(encurtarDescricao("  Massa   fresca\n caseira ")).toBe("Massa fresca caseira");
  });

  it("corta no limite com reticências", () => {
    const texto = "a".repeat(LIMITE_DESCRICAO + 20);
    const curto = encurtarDescricao(texto);
    expect(curto).toHaveLength(LIMITE_DESCRICAO);
    expect(curto.endsWith("…")).toBe(true);
  });
});

describe("metadados por restaurante", () => {
  it("cada restaurante tem título, descrição e prévia próprios", () => {
    const [demo, aurora, cantina] = RESTAURANTES_DEMO.map(metadadosRestaurante);
    expect(cantina).toEqual({
      title: "Cardápio — Cantina da Praça (exemplo)",
      description: "Cantina fictícia de exemplo: massas caseiras e bebidas geladas.",
      openGraph: {
        title: "Cardápio — Cantina da Praça (exemplo)",
        description: "Cantina fictícia de exemplo: massas caseiras e bebidas geladas.",
        siteName: "Cantina da Praça (exemplo)",
        locale: "pt_BR",
        type: "website",
      },
    });
    expect(new Set([demo.title, aurora.title, cantina.title]).size).toBe(3);
  });

  it("sem descrição cadastrada usa um texto padrão com o nome", () => {
    expect(metadadosRestaurante(semDescricao).description).toBe(
      "Cardápio digital de Restaurante R, com pratos em 3D e realidade aumentada.",
    );
  });

  it("produto usa o próprio nome e descrição", () => {
    const lasanha = PRODUTOS_DEMO.find((p) => p.id === "cantina-lasanha")!;
    const metadados = metadadosProduto(RESTAURANTES_DEMO[2], lasanha);
    expect(metadados.title).toBe("Lasanha da casa — Cantina da Praça (exemplo)");
    expect(metadados.description).toBe("Camadas de massa, molho de tomate, presunto e queijo gratinado.");
    expect(metadados.openGraph).toMatchObject({ siteName: "Cantina da Praça (exemplo)" });
  });
});
