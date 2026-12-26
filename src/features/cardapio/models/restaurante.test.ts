import { describe, expect, it } from "vitest";

import { corDeContraste, luminancia, normalizarCor, slugReservado, TEMA_PADRAO, variaveisDoTema } from "./restaurante";

describe("normalizarCor", () => {
  it("aceita #rrggbb e padroniza em minúsculas", () => {
    expect(normalizarCor("#AABBCC", "#000000")).toBe("#aabbcc");
  });

  it("usa a cor padrão para valores fora do formato", () => {
    expect(normalizarCor(undefined, "#111111")).toBe("#111111");
    expect(normalizarCor("red", "#111111")).toBe("#111111");
    expect(normalizarCor("#abc", "#111111")).toBe("#111111");
    expect(normalizarCor("#000000; background:url(x)", "#111111")).toBe("#111111");
  });
});

describe("luminancia e corDeContraste", () => {
  it("calcula os extremos", () => {
    expect(luminancia("#000000")).toBe(0);
    expect(luminancia("#ffffff")).toBeCloseTo(1);
  });

  it("escolhe texto branco em fundo escuro e preto em fundo claro", () => {
    expect(corDeContraste("#14532d")).toBe("#ffffff");
    expect(corDeContraste("#1f2937")).toBe("#ffffff");
    expect(corDeContraste("#f59e0b")).toBe("#000000");
    expect(corDeContraste("#fafaf9")).toBe("#000000");
  });
});

describe("variaveisDoTema", () => {
  it("gera as variáveis --marca-* com as cores de contraste", () => {
    expect(
      variaveisDoTema({ primaria: "#14532D", secundaria: "#f59e0b", fundo: "#ffffff", texto: "#111111" }),
    ).toMatchObject({
      "--marca-primaria": "#14532d",
      "--marca-secundaria": "#f59e0b",
      "--marca-fundo": "#ffffff",
      "--marca-texto": "#111111",
      "--marca-sobre-primaria": "#ffffff",
      "--marca-sobre-secundaria": "#000000",
    });
  });

  it("inclui as variáveis derivadas (superfície, texto suave, bordas e foco)", () => {
    const variaveis = variaveisDoTema({ primaria: "#14532D", secundaria: "#f59e0b", fundo: "#ffffff", texto: "#111111" });
    expect(Object.keys(variaveis)).toHaveLength(12);
    expect(variaveis["--marca-superficie"]).toBe("#ffffff");
    expect(variaveis["--marca-foco"]).toBe("#14532d");
  });

  it("cai no tema padrão quando as cores faltam ou são inválidas", () => {
    const variaveis = variaveisDoTema({ primaria: "azul" });
    expect(variaveis["--marca-primaria"]).toBe(TEMA_PADRAO.primaria);
    expect(variaveis["--marca-fundo"]).toBe(TEMA_PADRAO.fundo);
  });
});

describe("slugReservado", () => {
  it("reserva as rotas do sistema, sem diferenciar maiúsculas", () => {
    expect(slugReservado("painel")).toBe(true);
    expect(slugReservado("Painel")).toBe(true);
    expect(slugReservado("prova-ar")).toBe(true);
    for (const slug of ["plataforma", "arquivos", "modelos", "api", "privacidade"]) expect(slugReservado(slug)).toBe(true);
    expect(slugReservado("demo")).toBe(false);
  });
});
