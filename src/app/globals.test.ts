import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { TEMA_PADRAO, variaveisDoTema } from "@/features/cardapio/models/restaurante";
import { CONTRASTE_TEXTO, razaoDeContraste } from "@/features/cardapio/models/tema-contraste";

/** Conteúdo de globals.css, lido do disco para conferir os tokens. */
const CSS = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

/** Lê as variáveis `--nome: #rrggbb;` do primeiro bloco `:root { ... }`. */
function variaveisDoRoot(): Record<string, string> {
  const bloco = CSS.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  return Object.fromEntries([...bloco.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));
}

describe("globals.css", () => {
  it("tem em :root o tema padrão já derivado pelo código (TEMA_PADRAO)", () => {
    expect(variaveisDoRoot()).toMatchObject(variaveisDoTema(TEMA_PADRAO));
  });

  it.each(["sucesso", "atencao", "erro", "info"])("o par de status %s tem contraste de texto", (status) => {
    const root = variaveisDoRoot();
    const fundo = root[`--status-${status}-fundo`];
    const texto = root[`--status-${status}-texto`];
    expect(razaoDeContraste(texto, fundo)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
  });

  it("mantém as classes antigas (bg-marca-primaria, text-marca-texto etc.)", () => {
    for (const cor of ["primaria", "secundaria", "fundo", "texto"]) {
      expect(CSS).toContain(`--color-marca-${cor}: var(--marca-${cor});`);
    }
  });

  it("o azul do painel tem contraste com o texto branco e com o fundo", () => {
    expect(razaoDeContraste("#1d4f8a", "#ffffff")).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
    expect(razaoDeContraste("#1d4f8a", TEMA_PADRAO.fundo)).toBeGreaterThanOrEqual(3);
    expect(CSS).toMatch(/\[data-marca="painel"\][^}]*--marca-primaria: #1d4f8a;/);
  });
});
