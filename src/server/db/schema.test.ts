import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { categorias, membros, modelos3d, produtos, restaurantes, sessoes, usuarios } from "./schema";

describe("restrições do banco", () => {
  it("declara vínculos de tenant e chaves do catálogo", () => {
    const membrosConfig = getTableConfig(membros);
    expect(membrosConfig.primaryKeys[0].columns.map(({ name }) => name)).toEqual(["usuario_id", "restaurante_id"]);
    expect(membrosConfig.indexes[0].config.columns[0]).toMatchObject({ name: "restaurante_id" });
    expect(getTableConfig(categorias).uniqueConstraints.map(({ columns }) => columns.map(({ name }) => name)))
      .toContainEqual(["restaurante_id", "slug"]);
    for (const tabela of [produtos, modelos3d]) {
      expect(getTableConfig(tabela).foreignKeys.some((fk) => fk.reference().columns.length === 2)).toBe(true);
    }
  });

  it("protege credenciais, sessões, preços e auditoria da escala", () => {
    expect(getTableConfig(restaurantes).columns.find(({ name }) => name === "slug")?.isUnique).toBe(true);
    expect(getTableConfig(usuarios).columns.find(({ name }) => name === "email")?.isUnique).toBe(true);
    expect(getTableConfig(sessoes).foreignKeys[0].onDelete).toBe("cascade");
    expect(getTableConfig(produtos).checks.map(({ name }) => name)).toContain("produtos_preco_valido");
    expect(getTableConfig(modelos3d).checks.map(({ name }) => name)).toEqual([
      "modelos_3d_ar_utilizavel", "modelos_3d_validacao_fisica_auditada",
    ]);
  });
});
