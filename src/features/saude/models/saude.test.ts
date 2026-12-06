import { describe, expect, it } from "vitest";
import { configurada, migrationPelaData, statusDaSaude, ultimaDoDiario, versaoDoDeploy, type RelatorioSaude } from "./saude";

const diario = [
  { when: 100, tag: "0000_inicio" },
  { when: 300, tag: "0002_depois" },
  { when: 200, tag: "0001_meio" },
];

/** Relatório com banco e armazenamento na situação pedida. */
function relatorio(banco: "ok" | "erro", armazenamento: "ok" | "erro" = "ok"): RelatorioSaude {
  return {
    ok: banco === "ok" && armazenamento === "ok", versao: "local",
    banco: { situacao: banco, ultimaMigration: null, migrationDoCodigo: "0002_depois" },
    armazenamento: { tipo: "blob", situacao: armazenamento },
    segredoQrConfigurado: false, siteUrlConfigurada: false,
  };
}

describe("saúde do deploy: regras", () => {
  it("versão curta do commit, ou 'local' fora da Vercel", () => {
    expect(versaoDoDeploy("26a0d3f9b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6")).toBe("26a0d3f");
    expect(versaoDoDeploy(undefined)).toBe("local");
    expect(versaoDoDeploy("   ")).toBe("local");
  });

  it("acha a migration aplicada pelo created_at do Drizzle", () => {
    expect(migrationPelaData(diario, 200)).toBe("0001_meio");
    expect(migrationPelaData(diario, null)).toBeNull();
    expect(migrationPelaData(diario, 999)).toBe("desconhecida (999)");
  });

  it("a última do código é a de maior data, não a última da lista", () => {
    expect(ultimaDoDiario(diario)).toBe("0002_depois");
    expect(ultimaDoDiario([])).toBe("nenhuma");
  });

  it("503 só com o banco fora; Blob fora continua 200", () => {
    expect(statusDaSaude(relatorio("ok"))).toBe(200);
    expect(statusDaSaude(relatorio("ok", "erro"))).toBe(200);
    expect(statusDaSaude(relatorio("erro"))).toBe(503);
  });

  it("variável vazia ou só com espaços conta como não configurada", () => {
    expect(configurada("x")).toBe(true);
    expect(configurada(" ")).toBe(false);
    expect(configurada(undefined)).toBe(false);
  });
});
