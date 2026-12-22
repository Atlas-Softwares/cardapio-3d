import { describe, expect, it } from "vitest";
import { calcularCalibracao, diametroDoModelo, lerDiametro, textoComparacao } from "./calibracao";

/** Prato escaneado em unidade errada: 2,8 × 2,8 × 0,25 (10 vezes menor que o real). */
const escaneado = { larguraCm: 2.8, profundidadeCm: 2.8, alturaCm: 0.25 };

describe("calibração do modelo escaneado", () => {
  it("usa o maior lado horizontal como diâmetro", () => {
    expect(diametroDoModelo({ larguraCm: 20, profundidadeCm: 31, alturaCm: 50 })).toBe(31);
  });

  it("calcula o fator e as medidas finais pelo diâmetro real", () => {
    const { fator, dimensoes } = calcularCalibracao(escaneado, 28);
    expect(fator).toBeCloseTo(10);
    expect(dimensoes).toEqual({ larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 });
  });

  it("reduz um modelo grande demais e nunca zera a altura", () => {
    const { fator, dimensoes } = calcularCalibracao({ larguraCm: 2800, profundidadeCm: 2000, alturaCm: 1 }, 28);
    expect(fator).toBeCloseTo(0.01);
    expect(dimensoes).toEqual({ larguraCm: 28, profundidadeCm: 20, alturaCm: 0.1 });
  });

  it("recusa diâmetro fora da faixa e modelo sem medida", () => {
    expect(() => calcularCalibracao(escaneado, 0)).toThrow("Informe o tamanho real entre 1 e 200 cm.");
    expect(() => calcularCalibracao(escaneado, 500)).toThrow("Informe o tamanho real");
    expect(() => calcularCalibracao({ larguraCm: 0, profundidadeCm: 0, alturaCm: 1 }, 28)).toThrow("Não foi possível medir");
  });

  it("lê o diâmetro com vírgula e recusa texto inválido", () => {
    expect(lerDiametro(" 27,5 ")).toBe(27.5);
    expect(lerDiametro("abc")).toBeNull();
    expect(lerDiametro("0")).toBeNull();
  });

  it("mostra a comparação antes de aplicar", () => {
    expect(textoComparacao(escaneado, 28)).toBe("Seu modelo mede 2,8 cm; o prato real mede 28 cm.");
    expect(textoComparacao(escaneado, null)).toBe("Seu modelo mede 2,8 cm de diâmetro (maior lado).");
  });
});
