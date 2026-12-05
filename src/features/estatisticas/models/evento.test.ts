import { describe, expect, it } from "vitest";
import { diaEmUtc, TIPOS_EVENTO, validarEvento } from "./evento";

describe("validarEvento", () => {
  it("aceita cada tipo fixo com slugs canônicos", () => {
    for (const tipo of TIPOS_EVENTO) {
      expect(validarEvento({ restaurante: "demo", produto: "abacate-demonstrativo", tipo })).toEqual({
        restaurante: "demo", produto: "abacate-demonstrativo", tipo,
      });
    }
  });

  it("recusa campos extras, faltantes ou fora do formato", () => {
    const base = { restaurante: "demo", produto: "prato", tipo: "abrir-3d" };
    expect(validarEvento({ ...base, ip: "1.2.3.4" })).toBeNull();
    expect(validarEvento({ restaurante: "demo", produto: "prato" })).toBeNull();
    expect(validarEvento({ ...base, tipo: "comprar" })).toBeNull();
    expect(validarEvento({ ...base, restaurante: "Demo" })).toBeNull();
    expect(validarEvento({ ...base, produto: "prato--duplo" })).toBeNull();
    expect(validarEvento({ ...base, produto: "a".repeat(101) })).toBeNull();
    expect(validarEvento({ ...base, restaurante: "a".repeat(81) })).toBeNull();
    expect(validarEvento({ ...base, restaurante: 1 })).toBeNull();
    expect(validarEvento(null)).toBeNull();
    expect(validarEvento("demo")).toBeNull();
  });
});

describe("diaEmUtc", () => {
  it("usa o dia de calendário em UTC, inclusive na virada do mês", () => {
    const agora = new Date("2026-12-01T02:30:00Z");
    expect(diaEmUtc(agora)).toBe("2026-12-01");
    expect(diaEmUtc(agora, 1)).toBe("2026-11-30");
    expect(diaEmUtc(agora, 29)).toBe("2026-11-02");
    expect(agora.toISOString()).toBe("2026-12-01T02:30:00.000Z");
  });
});
