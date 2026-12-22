import { describe, expect, it } from "vitest";

import {
  CONTRASTE_COMPONENTE,
  CONTRASTE_TEXTO,
  derivarTema,
  misturar,
  razaoDeContraste,
  type TemaDerivado,
} from "./tema-contraste";
import type { TemaRestaurante } from "./restaurante";

/** As marcas de exemplo do Figma (coleção "Marca"). */
const MARCAS: Record<string, TemaRestaurante> = {
  brasa: { primaria: "#b83a0a", secundaria: "#f2b705", fundo: "#fbf8f3", texto: "#221e1a" },
  cantinaVerde: { primaria: "#1e5631", secundaria: "#f59e0b", fundo: "#f7f7f2", texto: "#1c1917" },
  bistroAurora: { primaria: "#e8834a", secundaria: "#f2c14e", fundo: "#1a1614", texto: "#f5efe8" },
};

/** Gera uma grade determinística de cores para testar a garantia em muitas marcas. */
function grade(): string[] {
  const passos = ["00", "33", "66", "99", "cc", "ff"];
  const cores: string[] = [];
  for (const r of passos) for (const g of passos) for (const b of passos) cores.push(`#${r}${g}${b}`);
  return cores;
}

/** Confere as garantias de contraste de um tema derivado. */
function conferirGarantias(d: TemaDerivado) {
  expect(razaoDeContraste(d.sobrePrimaria, d.primaria)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
  expect(razaoDeContraste(d.sobreSecundaria, d.secundaria)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
  for (const fundo of [d.fundo, d.superficie, d.superficie2]) {
    expect(razaoDeContraste(d.textoSuave, fundo)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
  }
  expect(razaoDeContraste(d.bordaCampo, d.superficie)).toBeGreaterThanOrEqual(CONTRASTE_COMPONENTE);
  expect(razaoDeContraste(d.foco, d.fundo)).toBeGreaterThanOrEqual(CONTRASTE_COMPONENTE);
}

describe("razaoDeContraste", () => {
  it("vai de 1 (cores iguais) a 21 (preto e branco)", () => {
    expect(razaoDeContraste("#000000", "#ffffff")).toBeCloseTo(21);
    expect(razaoDeContraste("#ffffff", "#000000")).toBeCloseTo(21);
    expect(razaoDeContraste("#b83a0a", "#b83a0a")).toBe(1);
  });

  it("bate com os valores conferidos no DESIGN.md", () => {
    expect(razaoDeContraste("#b83a0a", "#ffffff")).toBeCloseTo(5.76, 1);
    expect(razaoDeContraste("#221e1a", "#fbf8f3")).toBeCloseTo(15.63, 1);
  });
});

describe("misturar", () => {
  it("devolve cada cor nos extremos e o meio-termo no meio", () => {
    expect(misturar("#000000", "#ffffff", 1)).toBe("#000000");
    expect(misturar("#000000", "#ffffff", 0)).toBe("#ffffff");
    expect(misturar("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("limita o peso entre 0 e 1", () => {
    expect(misturar("#000000", "#ffffff", 2)).toBe("#000000");
    expect(misturar("#000000", "#ffffff", -1)).toBe("#ffffff");
  });
});

describe("derivarTema", () => {
  it.each(Object.entries(MARCAS))("garante o contraste na marca %s", (_nome, tema) => {
    conferirGarantias(derivarTema(tema));
  });

  it("mantém as 4 cores escolhidas pelo restaurante", () => {
    const d = derivarTema(MARCAS.brasa);
    expect(d).toMatchObject(MARCAS.brasa);
  });

  it("usa superfície branca em fundo claro e mais clara que o fundo em fundo escuro", () => {
    expect(derivarTema(MARCAS.brasa).superficie).toBe("#ffffff");
    const escuro = derivarTema(MARCAS.bistroAurora);
    expect(escuro.superficie).not.toBe("#ffffff");
    expect(razaoDeContraste(escuro.superficie, "#000000")).toBeGreaterThan(razaoDeContraste(escuro.fundo, "#000000"));
  });

  it("usa a primária como foco quando ela aparece sobre o fundo; senão, o texto", () => {
    expect(derivarTema(MARCAS.brasa).foco).toBe("#b83a0a");
    // Primária quase igual ao fundo: o foco cai para o texto.
    const claro = derivarTema({ primaria: "#fbf3e3", secundaria: "#f2b705", fundo: "#fbf8f3", texto: "#221e1a" });
    expect(claro.foco).toBe("#221e1a");
  });

  it("mantém o texto suave legível mesmo quando o texto escolhido tem pouco contraste", () => {
    const ruim = derivarTema({ primaria: "#b83a0a", secundaria: "#f2b705", fundo: "#ffffff", texto: "#dddddd" });
    expect(ruim.texto).toBe("#dddddd");
    expect(razaoDeContraste(ruim.textoSuave, ruim.fundo)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
  });

  it("garante o contraste em uma grade de 216 primárias × fundos claros e escuros", () => {
    const fundos: TemaRestaurante[] = [
      { primaria: "", secundaria: "", fundo: "#ffffff", texto: "#111111" },
      { primaria: "", secundaria: "", fundo: "#f7f3ea", texto: "#2b2b2b" },
      { primaria: "", secundaria: "", fundo: "#121212", texto: "#f0f0f0" },
      { primaria: "", secundaria: "", fundo: "#1f2a44", texto: "#ffffff" },
    ];
    for (const base of fundos) {
      for (const cor of grade()) conferirGarantias(derivarTema({ ...base, primaria: cor, secundaria: cor }));
    }
  });
});
