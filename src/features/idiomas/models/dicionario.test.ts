import { describe, expect, it } from "vitest";
import { ALERGENOS, DIETAS, ROTULO_ALERGENO, ROTULO_DIETA } from "@/features/cardapio/models/alimentacao";
import { TEXTO_ESGOTADO } from "@/features/cardapio/models/disponibilidade";
import { MOTIVOS } from "@/features/mesa-garcom/models/chamados";
import { DICIONARIOS } from "./dicionario";

/** Lista os caminhos de todas as folhas (texto ou função) de um dicionário. */
function chaves(valor: unknown, prefixo = ""): string[] {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return [prefixo];
  return Object.entries(valor).flatMap(([chave, filho]) => chaves(filho, prefixo ? `${prefixo}.${chave}` : chave)).sort();
}

/** Todos os textos de um dicionário, com as funções chamadas com valores de exemplo. */
function textos(valor: unknown): string[] {
  if (typeof valor === "string") return [valor];
  if (typeof valor === "function") return [String(valor(7))];
  if (Array.isArray(valor)) return valor.flatMap(textos);
  if (typeof valor === "object" && valor !== null) return Object.values(valor).flatMap(textos);
  return [];
}

describe("dicionários", () => {
  it("inglês e espanhol têm exatamente as mesmas chaves do português", () => {
    const pt = chaves(DICIONARIOS.pt);
    expect(chaves(DICIONARIOS.en)).toEqual(pt);
    expect(chaves(DICIONARIOS.es)).toEqual(pt);
  });

  it("nenhum texto fica vazio e os passos da folha AR são 3 em todos os idiomas", () => {
    for (const dicionario of Object.values(DICIONARIOS)) {
      expect(textos(dicionario).every((texto) => texto.trim().length > 0)).toBe(true);
      expect(dicionario.visualizador.passos).toHaveLength(3);
    }
  });

  it("o português repete os rótulos que o painel e o cardápio já usavam", () => {
    const { pt } = DICIONARIOS;
    for (const dieta of DIETAS) expect(pt.dieta[dieta]).toBe(ROTULO_DIETA[dieta]);
    for (const alergeno of ALERGENOS) expect(pt.alergeno[alergeno]).toBe(ROTULO_ALERGENO[alergeno]);
    expect(pt.cardapio.esgotado).toBe(TEXTO_ESGOTADO);
    expect(pt.mesa.motivos).toEqual(MOTIVOS);
  });

  it("as funções interpolam os valores em cada idioma", () => {
    expect(DICIONARIOS.pt.cardapio.encontrados(1)).toBe("1 produto encontrado");
    expect(DICIONARIOS.pt.cardapio.encontrados(2)).toBe("2 produtos encontrados");
    expect(DICIONARIOS.en.cardapio.encontrados(1)).toMatch(/^1 /);
    expect(DICIONARIOS.es.mesa.atendimento(4)).toContain("4");
    expect(DICIONARIOS.en.visualizador.preparandoPercentual(40)).toContain("40%");
  });
});
