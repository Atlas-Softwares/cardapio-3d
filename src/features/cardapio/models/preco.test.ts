import { describe, expect, it } from "vitest";

import { formatarPreco } from "./preco";

/** Troca o espaço não separável do Intl por espaço comum, para comparar textos. */
function normalizar(texto: string): string {
  return texto.replace(/ /g, " ");
}

describe("formatarPreco", () => {
  it("formata centavos em reais", () => {
    expect(normalizar(formatarPreco(2590))).toBe("R$ 25,90");
    expect(normalizar(formatarPreco(0))).toBe("R$ 0,00");
    expect(normalizar(formatarPreco(5))).toBe("R$ 0,05");
  });

  it("usa separador de milhar", () => {
    expect(normalizar(formatarPreco(123456))).toBe("R$ 1.234,56");
  });

  it("recusa valores inválidos", () => {
    expect(() => formatarPreco(-1)).toThrow(RangeError);
    expect(() => formatarPreco(10.5)).toThrow(RangeError);
    expect(() => formatarPreco(Number.NaN)).toThrow(RangeError);
  });
});
