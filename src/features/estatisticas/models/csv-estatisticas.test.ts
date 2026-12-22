import { describe, expect, it } from "vitest";
import { estatisticasParaCsv, nomeArquivoCsv } from "./csv-estatisticas";

const prato = (nome: string, visualizacoes: number, aberturas3d: number) => ({
  produtoId: nome, nome, visualizacoes, aberturas3d, toquesAr: 2, arIndisponivel: 1, arFalhou: 0,
});

describe("estatisticasParaCsv", () => {
  it("abre no Excel em português: BOM, ponto e vírgula e taxa com vírgula", () => {
    const csv = estatisticasParaCsv([prato("Picanha", 8, 3), prato("Salada", 0, 0)]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const linhas = csv.slice(1).trimEnd().split("\r\n");
    expect(linhas[0]).toBe("Prato;Visualizações;Aberturas do 3D;Toques em Ver na minha mesa;AR indisponível;Falhas ao abrir AR;Taxa de abertura 3D (%)");
    expect(linhas[1]).toBe("Picanha;8;3;2;1;0;37,5");
    // Sem visualizações, a taxa fica vazia (não 0 nem NaN).
    expect(linhas[2]).toBe("Salada;0;0;2;1;0;");
  });

  it("nome com separador ou aspas vira célula entre aspas", () => {
    const [, linha] = estatisticasParaCsv([prato('Arroz; feijão "da casa"', 1, 1)]).slice(1).split("\r\n");
    expect(linha.startsWith('"Arroz; feijão ""da casa"""')).toBe(true);
  });

  it("nome que parece fórmula não é executado pela planilha", () => {
    for (const nome of ["=HYPERLINK(\"x\")", "+1", "-1", "@SUM(A1)"]) {
      const [, linha] = estatisticasParaCsv([prato(nome, 1, 0)]).slice(1).split("\r\n");
      expect(linha.replace(/^"/, "").startsWith("'")).toBe(true);
    }
  });

  it("sem pratos, só o cabeçalho", () => {
    expect(estatisticasParaCsv([]).slice(1).trimEnd().split("\r\n")).toHaveLength(1);
  });
});

describe("nomeArquivoCsv", () => {
  it("usa a data de Brasília", () => {
    // 02:00 UTC do dia 23 ainda é dia 22 em Brasília.
    expect(nomeArquivoCsv("demo", 30, new Date("2026-12-23T02:00:00Z"))).toBe("estatisticas-demo-30-dias-2026-12-22.csv");
  });
});
