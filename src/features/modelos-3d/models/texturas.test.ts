import { Document } from "@gltf-transform/core";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { otimizarTexturas } from "./arquivo";

/** Cria mapas PNG usados em materiais opacos e com transparência. */
async function modeloComTexturas() {
  const doc = new Document();
  const png = await sharp({
    create: { width: 48, height: 24, channels: 4, background: { r: 64, g: 78, b: 128, alpha: 0.5 } },
  }).png().toBuffer();
  const mapas = Array.from({ length: 4 }, () => doc.createTexture().setMimeType("image/png").setImage(png));
  const [cor, orm, normal, transparente] = mapas;
  doc.createMaterial().setBaseColorTexture(cor).setMetallicRoughnessTexture(orm)
    .setOcclusionTexture(orm).setNormalTexture(normal);
  doc.createMaterial().setAlphaMode("MASK").setBaseColorTexture(transparente);
  return { doc, mapas };
}

describe("otimização das texturas GLB", () => {
  it("redimensiona os mapas e converte somente cor opaca e ORM para JPEG", async () => {
    const { doc, mapas } = await modeloComTexturas();
    await otimizarTexturas(doc, 24, true);
    expect(mapas.map((mapa) => mapa.getSize())).toEqual(Array.from({ length: 4 }, () => [24, 12]));
    expect(mapas.map((mapa) => mapa.getMimeType())).toEqual(["image/jpeg", "image/jpeg", "image/png", "image/png"]);
  });

  it("mantém o formato sem a opção JPEG e preserva dimensões menores", async () => {
    const { doc, mapas } = await modeloComTexturas();
    await otimizarTexturas(doc, 64, false);
    expect(mapas.every((mapa) => mapa.getMimeType() === "image/png")).toBe(true);
    expect(mapas[0].getSize()).toEqual([48, 24]);
  });

  it("rejeita um limite inválido", async () => {
    await expect(otimizarTexturas(new Document(), 2049, false)).rejects.toThrow("--textura-max");
  });
});
