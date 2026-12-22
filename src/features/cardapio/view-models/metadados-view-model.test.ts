import { describe, expect, it } from "vitest";

import type { Restaurante } from "../models/restaurante";
import { RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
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
    const [demo, extra] = [RESTAURANTES_DEMO[0], RESTAURANTE_EXTRA].map(metadadosRestaurante);
    expect(demo).toEqual({
      title: "Cardápio — Restaurante Demonstração (exemplo)",
      description: "Cardápio de demonstração com pratos em 3D e realidade aumentada.",
      openGraph: {
        title: "Cardápio — Restaurante Demonstração (exemplo)",
        description: "Cardápio de demonstração com pratos em 3D e realidade aumentada.",
        siteName: "Restaurante Demonstração (exemplo)",
        locale: "pt_BR",
        type: "website",
      },
    });
    expect(extra.title).toBe("Cardápio — Casa Noturna (teste)");
    expect(extra.title).not.toBe(demo.title);
  });

  it("sem descrição cadastrada usa um texto padrão com o nome", () => {
    expect(metadadosRestaurante(semDescricao).description).toBe(
      "Cardápio digital de Restaurante R, com pratos em 3D e realidade aumentada.",
    );
  });

  it("produto usa o próprio nome e descrição", () => {
    const paoDeQueijo = PRODUTOS_DEMO.find((p) => p.slug === "pao-de-queijo")!;
    const metadados = metadadosProduto(RESTAURANTES_DEMO[0], paoDeQueijo);
    expect(metadados.title).toBe("Pão de queijo (porção) — Restaurante Demonstração (exemplo)");
    expect(metadados.description).toBe("Porção com 6 unidades. Produto sem modelo 3D: aparece só com foto.");
    expect(metadados.openGraph).toMatchObject({ siteName: "Restaurante Demonstração (exemplo)" });
  });
});
