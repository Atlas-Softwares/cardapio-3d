import { describe, expect, it } from "vitest";

import {
  CHAVE_COMO_FUNCIONA_AR,
  jaViuComoFunciona,
  marcarComoFuncionaVisto,
  situacaoVerNaMesa,
} from "./como-funciona-ar";

/** Armazenamento em memória para os testes. */
function memoria() {
  const dados = new Map<string, string>();
  return { getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v), dados };
}

/** Armazenamento que recusa tudo (navegação privada antiga, cota cheia). */
const bloqueado = {
  getItem: () => {
    throw new Error("bloqueado");
  },
  setItem: () => {
    throw new Error("bloqueado");
  },
};

describe("folha Como funciona", () => {
  it("começa não vista e passa a vista depois de marcar", () => {
    const armazenamento = memoria();
    expect(jaViuComoFunciona(armazenamento)).toBe(false);
    marcarComoFuncionaVisto(armazenamento);
    expect(armazenamento.dados.get(CHAVE_COMO_FUNCIONA_AR)).toBe("1");
    expect(jaViuComoFunciona(armazenamento)).toBe(true);
  });

  it("sem armazenamento ou com ele bloqueado, mostra de novo e não quebra", () => {
    expect(jaViuComoFunciona(null)).toBe(false);
    expect(jaViuComoFunciona(bloqueado)).toBe(false);
    expect(() => marcarComoFuncionaVisto(bloqueado)).not.toThrow();
  });
});

describe("situacaoVerNaMesa", () => {
  it("fica oculto sem permissão de AR, com erro ou quando o aparelho não abre AR", () => {
    expect(situacaoVerNaMesa(false, "capa", "verificando")).toBe("oculto");
    expect(situacaoVerNaMesa(true, "erro", "verificando")).toBe("oculto");
    expect(situacaoVerNaMesa(true, "pronto", "ar-indisponivel")).toBe("oculto");
    expect(situacaoVerNaMesa(true, "pronto", "ar-falhou")).toBe("oculto");
  });

  it("na capa está pronto (o toque começa a carga); baixando ou conferindo, preparando", () => {
    expect(situacaoVerNaMesa(true, "capa", "verificando")).toBe("pronto");
    expect(situacaoVerNaMesa(true, "carregando", "verificando")).toBe("preparando");
    expect(situacaoVerNaMesa(true, "pronto", "verificando")).toBe("preparando");
    expect(situacaoVerNaMesa(true, "pronto", "disponivel")).toBe("pronto");
  });
});
