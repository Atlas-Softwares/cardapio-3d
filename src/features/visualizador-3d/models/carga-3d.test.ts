import { describe, expect, it } from "vitest";

import { estaOnline, motivoDaFalha, percentualExibido } from "./carga-3d";

describe("carga do 3D", () => {
  it("sem conexão vence os outros motivos; senão, travou vira 'lento'", () => {
    expect(motivoDaFalha(false, false)).toBe("sem-internet");
    expect(motivoDaFalha(false, true)).toBe("sem-internet");
    expect(motivoDaFalha(true, true)).toBe("lento");
    expect(motivoDaFalha(true, false)).toBe("falha");
  });

  it("mostra no máximo 99% antes do load e trata valores inválidos", () => {
    expect(percentualExibido(0.424)).toBe(42);
    expect(percentualExibido(1)).toBe(99);
    expect(percentualExibido(1.4)).toBe(99);
    expect(percentualExibido(0)).toBe(0);
    expect(percentualExibido(-0.2)).toBe(0);
    expect(percentualExibido(Number.NaN)).toBe(0);
    expect(percentualExibido(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("considera conectado quando o navegador não informa", () => {
    expect(estaOnline(undefined)).toBe(true);
    expect(estaOnline({ onLine: true })).toBe(true);
    expect(estaOnline({ onLine: false })).toBe(false);
  });
});
