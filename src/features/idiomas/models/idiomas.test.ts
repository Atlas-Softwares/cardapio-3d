import { describe, expect, it } from "vitest";
import {
  ehIdioma, ehIdiomaExtra, escolherIdioma, IDIOMAS_LIGADOS, idiomasAtivos, lerIdioma, traduzirCampo, validarIdiomasHabilitados, validarTraducoes,
} from "./idiomas";

describe("identificação do idioma", () => {
  it("reconhece só pt, en e es (e só en/es como extras)", () => {
    expect(["pt", "en", "es"].every(ehIdioma)).toBe(true);
    expect(ehIdioma("fr")).toBe(false);
    expect(ehIdioma(3)).toBe(false);
    expect(ehIdiomaExtra("en")).toBe(true);
    expect(ehIdiomaExtra("pt")).toBe(false);
  });

  it("lê o idioma tolerando espaços e maiúsculas", () => {
    expect(lerIdioma(" EN ")).toBe("en");
    expect(lerIdioma("de")).toBeNull();
    expect(lerIdioma(null)).toBeNull();
    expect(lerIdioma(undefined)).toBeNull();
  });
});

describe("escolherIdioma", () => {
  const ambos = ["en", "es"] as const;

  it("?lang vence a aba e o navegador", () => {
    expect(escolherIdioma({ parametro: "es", guardado: "en", preferidos: ["en-US"], habilitados: ambos })).toBe("es");
  });

  it("?lang=pt volta ao português mesmo com outro idioma guardado", () => {
    expect(escolherIdioma({ parametro: "pt", guardado: "en", habilitados: ambos })).toBe("pt");
  });

  it("sem ?lang, vale o idioma guardado na aba", () => {
    expect(escolherIdioma({ parametro: null, guardado: "en", preferidos: ["es-MX"], habilitados: ambos })).toBe("en");
  });

  it("sem escolha anterior, segue a primeira preferência conhecida do navegador (com região)", () => {
    expect(escolherIdioma({ preferidos: ["fr-FR", "es-MX", "en"], habilitados: ambos })).toBe("es");
  });

  it("navegador em português fica em português mesmo com outros idiomas depois", () => {
    expect(escolherIdioma({ preferidos: ["pt-BR", "en"], habilitados: ambos })).toBe("pt");
  });

  it("idioma desligado pelo restaurante é ignorado em todas as fontes", () => {
    expect(escolherIdioma({ parametro: "es", guardado: "es", preferidos: ["es", "en"], habilitados: ["en"] })).toBe("en");
    expect(escolherIdioma({ parametro: "en", guardado: "en", preferidos: ["en"], habilitados: [] })).toBe("pt");
  });

  it("valor inválido na URL ou na aba cai para a próxima fonte; sem nada, português", () => {
    expect(escolherIdioma({ parametro: "xx", guardado: "??", preferidos: ["en"], habilitados: ambos })).toBe("en");
    expect(escolherIdioma({ habilitados: ambos })).toBe("pt");
  });
});

describe("traduzirCampo", () => {
  const traducoes = { en: { nome: "Orange juice", descricao: "  " }, es: { nome: "Jugo" } };

  it("usa a tradução do idioma escolhido", () => {
    expect(traduzirCampo("Suco", traducoes, "en", "nome")).toBe("Orange juice");
    expect(traduzirCampo("Suco", traducoes, "es", "nome")).toBe("Jugo");
  });

  it("sem tradução (ou só espaços), mostra o português", () => {
    expect(traduzirCampo("Copo de 300 ml", traducoes, "en", "descricao")).toBe("Copo de 300 ml");
    expect(traduzirCampo("Copo de 300 ml", traducoes, "es", "descricao")).toBe("Copo de 300 ml");
    expect(traduzirCampo("Suco", undefined, "en", "nome")).toBe("Suco");
  });

  it("em português, devolve sempre o original", () => {
    expect(traduzirCampo("Suco", traducoes, "pt", "nome")).toBe("Suco");
  });
});

describe("validarTraducoes", () => {
  const limites = { nome: 10, descricao: 20 };

  it("tira espaços, remove campos e idiomas vazios", () => {
    expect(validarTraducoes({
      en: { nome: "  Juice ", descricao: "" },
      es: { nome: "   ", descricao: null },
    }, limites)).toEqual({ en: { nome: "Juice" } });
  });

  it("ausente vira objeto vazio; idioma nulo é ignorado", () => {
    expect(validarTraducoes(undefined, limites)).toEqual({});
    expect(validarTraducoes(null, limites)).toEqual({});
    expect(validarTraducoes({ en: null }, limites)).toEqual({});
  });

  it("recusa idioma fora de en/es e formatos inválidos", () => {
    expect(() => validarTraducoes({ pt: { nome: "x" } }, limites)).toThrow("Idioma de tradução inválido.");
    expect(() => validarTraducoes([], limites)).toThrow("Traduções inválidas.");
    expect(() => validarTraducoes("en", limites)).toThrow("Traduções inválidas.");
    expect(() => validarTraducoes({ en: ["x"] }, limites)).toThrow("Traduções inválidas.");
    expect(() => validarTraducoes({ en: { nome: 3 } }, limites)).toThrow("Traduções inválidas.");
  });

  it("aplica os mesmos limites do português", () => {
    expect(() => validarTraducoes({ en: { nome: "x".repeat(11) } }, limites)).toThrow("A tradução passou de 10 caracteres.");
    expect(() => validarTraducoes({ es: { descricao: "x".repeat(21) } }, limites)).toThrow("A tradução passou de 20 caracteres.");
  });

  it("categoria (sem descrição) recusa descrição traduzida", () => {
    expect(() => validarTraducoes({ en: { descricao: "Text" } }, { nome: 80 })).toThrow("Este item não tem descrição para traduzir.");
  });
});

describe("validarIdiomasHabilitados", () => {
  it("normaliza a ordem e tira repetições", () => {
    expect(validarIdiomasHabilitados(["es", "en", "es"])).toEqual(["en", "es"]);
    expect(validarIdiomasHabilitados(undefined)).toEqual([]);
    expect(validarIdiomasHabilitados(null)).toEqual([]);
  });

  it("recusa português, idiomas desconhecidos e formato inválido", () => {
    expect(() => validarIdiomasHabilitados(["pt"])).toThrow("Idioma inválido.");
    expect(() => validarIdiomasHabilitados(["fr"])).toThrow("Idioma inválido.");
    expect(() => validarIdiomasHabilitados("en")).toThrow("Idioma inválido.");
  });
});

describe("MVP só em português", () => {
  it("a chave geral está desligada e nenhum idioma extra vale, mesmo ligado pelo restaurante", () => {
    expect(IDIOMAS_LIGADOS).toBe(false);
    expect(idiomasAtivos(["en", "es"])).toEqual([]);
    expect(idiomasAtivos(undefined)).toEqual([]);
  });

  it("com ?lang=en, aba e navegador em inglês, o cardápio fica em português", () => {
    expect(escolherIdioma({ parametro: "en", guardado: "es", preferidos: ["en-US"], habilitados: idiomasAtivos(["en", "es"]) })).toBe("pt");
  });

  it("ligar a chave de novo devolve os idiomas do restaurante (reversível)", () => {
    expect(idiomasAtivos(["en"], true)).toEqual(["en"]);
    expect(idiomasAtivos(undefined, true)).toEqual([]);
  });
});
