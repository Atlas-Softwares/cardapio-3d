import { describe, expect, it } from "vitest";
import { urlModelo } from "./url-modelo";

// Garante que painel e cardápio leem tanto a semente estática quanto as chaves de upload.
describe("urlModelo", () => {
  it("devolve o caminho estático da semente quando ele é do próprio restaurante", () => {
    expect(urlModelo("/modelos/demo/abacate.glb", "demo", "glb")).toBe("/modelos/demo/abacate.glb");
  });

  it("não aceita caminho estático de outro restaurante nem de outro formato", () => {
    expect(() => urlModelo("/modelos/bistro-aurora/abacate.glb", "demo", "glb")).toThrow();
    expect(() => urlModelo("/modelos/demo/abacate.glb", "demo", "usdz")).toThrow();
    expect(() => urlModelo("/modelos/demo/../segredo.glb", "demo", "glb")).toThrow();
  });

  it("monta a URL do armazenamento para chaves versionadas de upload", () => {
    const chave = `${crypto.randomUUID()}/${crypto.randomUUID()}/${"a".repeat(64)}.glb`;
    expect(urlModelo(chave, "demo", "glb")).toContain(chave);
  });
});
