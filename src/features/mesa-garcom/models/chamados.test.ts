import { describe, expect, it } from "vitest";
import { anuncioDeNovos, ehMotivo, lerMesa, tempoDeEspera, type ChamadoAberto } from "./chamados";

/** Chamado aberto de teste. */
const chamado = (id: string, mesa: number, motivo: ChamadoAberto["motivo"] = "garcom"): ChamadoAberto =>
  ({ id, mesa, motivo, criado: 0 });

describe("lerMesa", () => {
  it("aceita inteiros de 1 a 999, em número ou texto", () => {
    expect(lerMesa(1)).toBe(1);
    expect(lerMesa(999)).toBe(999);
    expect(lerMesa("12")).toBe(12);
  });

  it("recusa zero, negativos, frações, zeros à esquerda e fora do limite", () => {
    for (const valor of [0, -1, 1.5, 1000, "0", "01", "1000", "1e2", " 3", "", null, undefined, {}]) {
      expect(lerMesa(valor)).toBeNull();
    }
  });
});

describe("ehMotivo", () => {
  it("aceita só garçom e conta", () => {
    expect(ehMotivo("garcom")).toBe(true);
    expect(ehMotivo("conta")).toBe(true);
    expect(ehMotivo("sobremesa")).toBe(false);
    expect(ehMotivo(undefined)).toBe(false);
  });
});

describe("tempoDeEspera", () => {
  it("mostra minutos inteiros e trata relógio adiantado como agora", () => {
    expect(tempoDeEspera(0, 59_999)).toBe("Há menos de 1 min");
    expect(tempoDeEspera(0, 60_000)).toBe("Há 1 min");
    expect(tempoDeEspera(0, 12 * 60_000 + 5)).toBe("Há 12 min");
    expect(tempoDeEspera(10_000, 0)).toBe("Há menos de 1 min");
  });
});

describe("anuncioDeNovos", () => {
  it("não anuncia a primeira leitura nem uma fila sem novidades", () => {
    expect(anuncioDeNovos(undefined, [chamado("a", 1)])).toBe("");
    expect(anuncioDeNovos(new Set(["a"]), [chamado("a", 1)])).toBe("");
    expect(anuncioDeNovos(new Set(["a", "b"]), [chamado("a", 1)])).toBe("");
  });

  it("anuncia um chamado novo com mesa e motivo, ou só a quantidade", () => {
    expect(anuncioDeNovos(new Set(["a"]), [chamado("a", 1), chamado("b", 7, "conta")]))
      .toBe("Novo chamado: mesa 7, Pedir a conta.");
    expect(anuncioDeNovos(new Set(), [chamado("a", 1), chamado("b", 2)])).toBe("2 novos chamados.");
  });
});
