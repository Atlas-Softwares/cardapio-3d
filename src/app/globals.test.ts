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

  it("a tinta café do painel tem contraste com o texto branco e com o fundo", () => {
    expect(razaoDeContraste("#2a1a12", "#ffffff")).toBeGreaterThanOrEqual(CONTRASTE_TEXTO);
    expect(razaoDeContraste("#2a1a12", TEMA_PADRAO.fundo)).toBeGreaterThanOrEqual(3);
    expect(CSS).toMatch(/\[data-marca="painel"\][^}]*--marca-primaria: #2a1a12;/);
  });

  it("declara durações de 120 a 300 ms e curvas distintas de entrada e saída", () => {
    for (const [nome, duracao] of [["rapida", 120], ["media", 200], ["lenta", 280]]) {
      expect(CSS).toContain(`--duracao-${nome}: ${duracao}ms;`);
    }
    const entrada = CSS.match(/--ease-entrada: ([^;]+);/)?.[1];
    const saida = CSS.match(/--ease-saida: ([^;]+);/)?.[1];
    expect(entrada).toMatch(/^cubic-bezier/);
    expect(saida).toMatch(/^cubic-bezier/);
    expect(entrada).not.toBe(saida);
  });

  it("respeita movimento reduzido nas capturas, libera os cliques e permite saída discreta dos diálogos", () => {
    const reduzido = CSS.split("@media (prefers-reduced-motion: reduce)")[1];
    expect(reduzido).toMatch(/::view-transition-group\(\*\)[\s\S]*::view-transition-image-pair\(\*\)[\s\S]*::view-transition-old\(\*\)[\s\S]*::view-transition-new\(\*\)\s*\{\s*animation: none !important;/);
    expect(CSS).toMatch(/::view-transition\s*\{\s*pointer-events: none;/);
    expect(CSS).toContain("@starting-style");
    expect(CSS).toContain("overlay var(--duracao-rapida) allow-discrete");
    expect(CSS).toContain("display var(--duracao-rapida) allow-discrete");
  });
});
