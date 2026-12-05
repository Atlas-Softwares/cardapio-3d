import { describe, expect, it } from "vitest";

import type { Modelo3D } from "@/shared/types/modelo-3d";

import { formatarCm, formatarMedidas, temArDisponivel, temModeloUtilizavel, type Produto } from "./produto";

/** Modelo 3D de teste; os campos podem ser trocados por teste. */
function modelo(extra: Partial<Modelo3D> = {}): Modelo3D {
  return {
    glbUrl: "/modelos/r/prato.glb",
    posterUrl: "/modelos/r/prato.svg",
    dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    validacaoEscala: "pendente",
    arHabilitado: true,
    origem: "modelagem",
    ...extra,
  };
}

/** Produto de teste, com ou sem modelo. */
function produto(modelo3d?: Modelo3D): Produto {
  return {
    id: "p1",
    restauranteSlug: "r",
    slug: "prato",
    categoriaSlug: "pratos",
    nome: "Prato",
    descricao: "",
    precoCentavos: 1000,
    foto: { url: "/modelos/r/prato.svg", descricao: "", ilustrativa: true },
    modelo: modelo3d,
  };
}

describe("temModeloUtilizavel / temArDisponivel", () => {
  it("produto sem modelo não tem 3D nem AR", () => {
    expect(temModeloUtilizavel(produto())).toBe(false);
    expect(temArDisponivel(produto())).toBe(false);
  });

  it("modelo com escala pendente ou validada é utilizável", () => {
    expect(temModeloUtilizavel(produto(modelo()))).toBe(true);
    expect(temModeloUtilizavel(produto(modelo({ validacaoEscala: "validada-arquivo" })))).toBe(true);
    expect(temModeloUtilizavel(produto(modelo({ validacaoEscala: "validada-aparelho" })))).toBe(true);
  });

  it("modelo reprovado ou sem GLB não é utilizável", () => {
    expect(temModeloUtilizavel(produto(modelo({ validacaoEscala: "reprovada" })))).toBe(false);
    expect(temModeloUtilizavel(produto(modelo({ glbUrl: "  " })))).toBe(false);
    expect(temArDisponivel(produto(modelo({ validacaoEscala: "reprovada" })))).toBe(false);
  });

  it("AR depende também da opção arHabilitado", () => {
    expect(temArDisponivel(produto(modelo()))).toBe(true);
    expect(temArDisponivel(produto(modelo({ arHabilitado: false })))).toBe(false);
  });
});

describe("formatação de medidas", () => {
  it("formata centímetros com vírgula decimal", () => {
    expect(formatarCm(2.5)).toBe("2,5 cm");
    expect(formatarCm(28)).toBe("28 cm");
  });

  it("resume largura × profundidade × altura", () => {
    expect(formatarMedidas({ larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 })).toBe("28 × 28 × 2,5 cm");
  });
});
