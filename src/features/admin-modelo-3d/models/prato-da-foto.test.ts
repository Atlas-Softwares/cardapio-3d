import { describe, expect, it } from "vitest";
import { gerarMalhaPrato, perfilComida, validarMedidasFoto } from "./prato-da-foto";

const limites = (valores: Float32Array, eixo: number) => {
  let min = Infinity;
  let max = -Infinity;
  for (let i = eixo; i < valores.length; i += 3) {
    min = Math.min(min, valores[i]);
    max = Math.max(max, valores[i]);
  }
  return { min, max };
};

describe("prato da foto: geometria", () => {
  it("valida as medidas com mensagens claras", () => {
    expect(validarMedidasFoto({ diametroCm: 28, alturaPratoCm: 2.5, alturaComidaCm: 0 })).toBeUndefined();
    expect(validarMedidasFoto({ diametroCm: Number.NaN, alturaPratoCm: 2.5, alturaComidaCm: 0 })).toMatch(/diâmetro/);
    expect(validarMedidasFoto({ diametroCm: 3, alturaPratoCm: 2.5, alturaComidaCm: 0 })).toMatch(/diâmetro/);
    expect(validarMedidasFoto({ diametroCm: 28, alturaPratoCm: 0, alturaComidaCm: 0 })).toMatch(/altura do prato/);
    expect(validarMedidasFoto({ diametroCm: 28, alturaPratoCm: 2.5, alturaComidaCm: -1 })).toMatch(/comida/);
  });

  it("a comida sobe no centro e some na aba do prato", () => {
    expect(perfilComida(0)).toBe(1);
    expect(perfilComida(0.36)).toBeCloseTo(0.5, 5);
    expect(perfilComida(0.72)).toBe(0);
    expect(perfilComida(1)).toBe(0);
  });

  it("tem o diâmetro e a altura reais, em metros, apoiado na mesa", () => {
    const malha = gerarMalhaPrato({ diametroCm: 28, alturaPratoCm: 2.5, alturaComidaCm: 4 });
    const x = limites(malha.posicoes, 0);
    const y = limites(malha.posicoes, 1);
    const z = limites(malha.posicoes, 2);
    expect(x.max - x.min).toBeCloseTo(0.28, 5);
    expect(z.max - z.min).toBeCloseTo(0.28, 5);
    expect(y.min).toBe(0);
    expect(y.max).toBeCloseTo(0.065, 5);
  });

  it("gera uma malha coerente: índices válidos, normais unitárias e UV dentro da foto", () => {
    const malha = gerarMalhaPrato({ diametroCm: 20, alturaPratoCm: 3, alturaComidaCm: 0 });
    const vertices = malha.posicoes.length / 3;
    expect(malha.indices.length % 3).toBe(0);
    expect(Math.max(...malha.indices)).toBeLessThan(vertices);
    for (let i = 0; i < malha.normais.length; i += 3) {
      expect(Math.hypot(malha.normais[i], malha.normais[i + 1], malha.normais[i + 2])).toBeCloseTo(1, 4);
    }
    expect(Math.min(...malha.uvs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...malha.uvs)).toBeLessThanOrEqual(1);
    // Prato raso: o centro do tampo (primeiro vértice) aponta para cima.
    expect(malha.normais[1]).toBeCloseTo(1, 4);
  });
});
