import { describe, expect, it } from "vitest";
import { ALERGENOS, DIETAS, opcoesAlimentares, ROTULO_ALERGENO, ROTULO_DIETA, validarDeclaracoes, validarOpcoesAlimentares } from "./alimentacao";

describe("opcoesAlimentares", () => {
  it("devolve só opções conhecidas, na ordem canônica e sem repetir", () => {
    expect(opcoesAlimentares(DIETAS, ["sem-lactose", "vegano", "vegano", "carnivoro", ""])).toEqual(["vegano", "sem-lactose"]);
    expect(opcoesAlimentares(ALERGENOS, [])).toEqual([]);
  });

  it("tem rótulo em português para cada opção", () => {
    expect(DIETAS.map((dieta) => ROTULO_DIETA[dieta])).toEqual(["Vegano", "Vegetariano", "Sem glúten", "Sem lactose"]);
    expect(ALERGENOS.every((alergeno) => ROTULO_ALERGENO[alergeno].length > 0)).toBe(true);
  });
});

describe("validarOpcoesAlimentares", () => {
  it("mantém ausente quando a ação não envia o campo", () => {
    expect(validarOpcoesAlimentares(DIETAS, undefined)).toBeUndefined();
  });

  it("normaliza uma seleção válida", () => {
    expect(validarOpcoesAlimentares(ALERGENOS, ["ovo", "gluten"])).toEqual(["gluten", "ovo"]);
  });

  it.each([
    ["texto em vez de lista", "vegano"],
    ["valor desconhecido", ["vegano", "paleo"]],
    ["mais itens que opções", [...DIETAS, "vegano"]],
  ])("recusa %s", (_caso, entrada) => {
    expect(() => validarOpcoesAlimentares(DIETAS, entrada)).toThrow("Selecione apenas as opções disponíveis em Dietas e Contém.");
  });
});

describe("validarDeclaracoes", () => {
  it.each([
    [["sem-gluten"], ["gluten"]],
    [["vegetariano"], ["peixe"]],
    [["vegano"], ["crustaceos"]],
    [["vegano"], ["leite"]],
    [["vegano"], ["ovo"]],
  ] as const)("recusa %j com %j", (dietas, alergenos) => {
    expect(() => validarDeclaracoes(dietas, alergenos)).toThrow("Selecione dietas compatíveis com os alergênicos marcados em Contém.");
  });

  it("aceita combinações possíveis, como sem lactose contendo leite", () => {
    expect(() => validarDeclaracoes(["sem-lactose", "vegetariano"], ["leite", "ovo"])).not.toThrow();
    expect(() => validarDeclaracoes(["vegano", "sem-gluten"], ["soja", "castanhas", "amendoim"])).not.toThrow();
    expect(() => validarDeclaracoes([], [])).not.toThrow();
  });
});
