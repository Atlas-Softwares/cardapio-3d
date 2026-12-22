import "server-only";
import { Document, NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { lerModelo, validarArquivo } from "../../features/modelos-3d/models/arquivo";
import { estaApoiadoNaMesa, limitesModelo, medirModelo } from "../../features/modelos-3d/models/escala";
import { gerarPratoTeste } from "../../features/modelos-3d/models/prato-teste";
import { otimizarGlb } from "./otimizar-glb";

const io = new NodeIO();

/**
 * PNG com pixels variados (uma textura de uma cor só seria trocada pelo fator de cor no prune).
 * Sempre os mesmos bytes para o mesmo tamanho, para o dedup reconhecer as cópias.
 */
function png(largura: number, altura: number) {
  const pixels = Buffer.alloc(largura * altura * 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = (i * 37) % 251;
  return sharp(pixels, { raw: { width: largura, height: altura, channels: 3 } }).png().toBuffer();
}

/** Prato de teste com duas texturas iguais (cópias) e uma malha que nenhuma cena usa. */
async function pratoComExcessos(larguraTextura = 16) {
  const doc = await gerarPratoTeste();
  const imagem = await png(larguraTextura, 8);
  const [porcelana, tinta] = doc.getRoot().listMaterials();
  porcelana.setBaseColorTexture(doc.createTexture("cor-a").setMimeType("image/png").setImage(imagem));
  tinta.setBaseColorTexture(doc.createTexture("cor-b").setMimeType("image/png").setImage(imagem));
  // Malha solta: entra no arquivo, mas não aparece em nenhuma cena.
  const sobra = doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0]).setType("VEC3")
    .setArray(new Float32Array(3000).fill(1));
  doc.createMesh("sobra").addPrimitive(doc.createPrimitive().setAttribute("POSITION", sobra));
  return doc;
}

describe("otimizarGlb", () => {
  it("junta texturas repetidas, tira o que não é usado e mantém as medidas do prato", async () => {
    const original = await io.writeBinary(await pratoComExcessos());
    const resultado = await otimizarGlb(original);
    expect(resultado.bytesAntes).toBe(original.length);
    expect(resultado.bytesDepois).toBe(resultado.bytes.length);
    expect(resultado.bytesDepois).toBeLessThan(resultado.bytesAntes);

    const doc = await lerModelo(resultado.bytes);
    expect(doc.getRoot().listTextures()).toHaveLength(1);
    expect(doc.getRoot().listMeshes().map((mesh) => mesh.getName())).not.toContain("sobra");
    const medidas = medirModelo(doc);
    expect(medidas.larguraCm).toBeCloseTo(28);
    expect(medidas.profundidadeCm).toBeCloseTo(28);
    expect(medidas.alturaCm).toBeCloseTo(2.5);
  });

  it("reduz textura acima de 2048 px mantendo a proporção, e o resultado passa na validação de publicação", async () => {
    const doc = new Document();
    const posicoes = doc.createAccessor().setBuffer(doc.createBuffer()).setType("VEC3")
      .setArray(new Float32Array([0, 0, 0, 0.2, 0.05, 0, 0, 0, 0.2]));
    const textura = doc.createTexture("foto").setMimeType("image/png").setImage(await png(3000, 1500));
    const material = doc.createMaterial().setBaseColorTexture(textura);
    doc.createScene().addChild(doc.createNode().setMesh(
      doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", posicoes).setMaterial(material))));
    const enviado = await io.writeBinary(doc);
    await expect(validarArquivo(enviado)).rejects.toThrow(/acima de 2048 px/);

    const resultado = await otimizarGlb(enviado);
    expect(resultado.texturasReduzidas).toBe(1);
    const publicado = await validarArquivo(resultado.bytes);
    expect(publicado.getRoot().listTextures()[0].getSize()).toEqual([2048, 1024]);
    expect(publicado.getRoot().listTextures()[0].getMimeType()).toBe("image/png");
  });

  it("publica o original quando ele já é válido e a otimização não o deixa menor", async () => {
    const original = await io.writeBinary(await gerarPratoTeste());
    const resultado = await otimizarGlb(original);
    expect(resultado.bytes.length).toBeLessThanOrEqual(original.length);
    expect(resultado.texturasReduzidas).toBe(0);
    expect(resultado.baseAjustada).toBe(false);
  });

  it("leva para a mesa o prato que flutua ou atravessa a mesa, sem mudar as medidas", async () => {
    for (const deslocamento of [[0.1, 0.3, -0.05], [0, -0.012, 0]] as const) {
      const doc = await gerarPratoTeste();
      const cena = doc.getRoot().listScenes()[0];
      const raiz = doc.createNode("deslocado").setTranslation([...deslocamento]);
      for (const filho of cena.listChildren()) {
        cena.removeChild(filho);
        raiz.addChild(filho);
      }
      cena.addChild(raiz);
      expect(estaApoiadoNaMesa(doc)).toBe(false);

      const resultado = await otimizarGlb(await io.writeBinary(doc));
      expect(resultado.baseAjustada).toBe(true);
      const publicado = await lerModelo(resultado.bytes);
      expect(estaApoiadoNaMesa(publicado)).toBe(true);
      expect(limitesModelo(publicado).min[1]).toBeCloseTo(0, 6);
      const medidas = medirModelo(publicado);
      expect(medidas.larguraCm).toBeCloseTo(28);
      expect(medidas.profundidadeCm).toBeCloseTo(28);
      expect(medidas.alturaCm).toBeCloseTo(2.5);
    }
  });

  it("recusa textura acima de 4096 px, arquivo acima de 15 MB e GLB sem assinatura", async () => {
    await expect(otimizarGlb(await io.writeBinary(await pratoComExcessos(4097)))).rejects.toThrow(/acima de 4096 px/);
    await expect(otimizarGlb(new Uint8Array(15_000_001))).rejects.toThrow(/15 MB/);
    await expect(otimizarGlb(new Uint8Array(64))).rejects.toThrow(/assinatura/);
  });
});
