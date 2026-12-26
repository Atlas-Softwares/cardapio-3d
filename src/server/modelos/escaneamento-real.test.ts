import "server-only";
import { Document, NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { LIMITE_GLB_BYTES, lerModelo } from "../../features/modelos-3d/models/arquivo";
import { estaApoiadoNaMesa, medirModelo } from "../../features/modelos-3d/models/escala";
import { otimizarGlb } from "./otimizar-glb";
import { validarUploadGlb } from "./validar-upload";

const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 6 };

/** Textura de 4096 px com ruído suave (não é cor única, então o prune não a remove). */
async function texturaGrande(px = 4096) {
  const bruto = Buffer.alloc(px * px * 3);
  for (let i = 0; i < bruto.length; i++) bruto[i] = (i * 37 + (i >> 12) * 11) % 251;
  return new Uint8Array(await sharp(bruto, { raw: { width: px, height: px, channels: 3 } }).jpeg({ quality: 85 }).toBuffer());
}

/**
 * GLB parecido com o de um app de escaneamento (Polycam, Scaniverse, Object Capture): malha densa
 * em grade (prato de 28 cm com a comida em cúpula de 6 cm), textura de 4096 px, origem fora do
 * centro e flutuando. `escala` simula unidade errada (100 = centímetros lidos como metros) e
 * `zParaCima` simula um exportador que não converteu o eixo para o Y do glTF.
 */
async function escaneamento({ lado = 320, escala = 1, zParaCima = false, textura }: {
  lado?: number; escala?: number; zParaCima?: boolean; textura: Uint8Array;
}) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const n = lado * lado;
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < lado; i++) for (let j = 0; j < lado; j++) {
    const k = i * lado + j;
    const x = (i / (lado - 1) - 0.5) * 0.28;
    const z = (j / (lado - 1) - 0.5) * 0.28;
    const r = Math.min(1, Math.hypot(x, z) / 0.14);
    const y = 0.06 * Math.max(0, 1 - r * r);
    const [a, b, c] = zParaCima ? [x, -z, y] : [x, y, z];
    pos.set([(a + 0.4) * escala, (b + 0.25) * escala, (c - 0.3) * escala], k * 3);
    uv.set([i / (lado - 1), j / (lado - 1)], k * 2);
  }
  const indices = new Uint32Array((lado - 1) * (lado - 1) * 6);
  let p = 0;
  for (let i = 0; i < lado - 1; i++) for (let j = 0; j < lado - 1; j++) {
    const k = i * lado + j;
    indices.set([k, k + 1, k + lado, k + 1, k + lado + 1, k + lado], p);
    p += 6;
  }
  const textura2 = doc.createTexture("scan").setImage(textura).setMimeType("image/jpeg");
  const material = doc.createMaterial("scan").setBaseColorTexture(textura2);
  const prim = doc.createPrimitive().setMaterial(material)
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(pos).setBuffer(buffer))
    .setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(uv).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(indices).setBuffer(buffer));
  doc.createScene().addChild(doc.createNode("scan").setMesh(doc.createMesh().addPrimitive(prim)));
  return new NodeIO().writeBinary(doc);
}

describe("GLB de app de escaneamento no envio do painel", { timeout: 120_000 }, () => {
  it("malha densa, textura de 4096 px e origem fora do centro: publica em 2048 px, na mesa e na escala", async () => {
    const textura = await texturaGrande();
    const enviado = await escaneamento({ textura });
    expect(enviado.length).toBeGreaterThan(5_000_000);
    expect(enviado.length).toBeLessThanOrEqual(LIMITE_GLB_BYTES);

    const resultado = await otimizarGlb(enviado);
    expect(resultado).toMatchObject({ texturasReduzidas: 1, baseAjustada: true });
    expect(resultado.bytesDepois).toBeLessThan(resultado.bytesAntes);
    const doc = await lerModelo(resultado.bytes);
    expect(doc.getRoot().listTextures()[0].getSize()).toEqual([2048, 2048]);
    expect(estaApoiadoNaMesa(doc)).toBe(true);
    const lidas = medirModelo(doc);
    expect(lidas.larguraCm).toBeCloseTo(28, 0);
    expect(lidas.alturaCm).toBeCloseTo(6, 0);

    await expect(validarUploadGlb(resultado.bytes, medidas)).resolves.toMatchObject({ validacaoEscala: "validada-arquivo" });
  });

  it("unidade errada ou eixo Z para cima: aceita o arquivo, mas a escala não confere (o painel pede calibração)", async () => {
    const textura = await texturaGrande(512);
    for (const opcoes of [{ escala: 100 }, { zParaCima: true }]) {
      const { bytes } = await otimizarGlb(await escaneamento({ lado: 64, textura, ...opcoes }));
      const { validacaoEscala } = await validarUploadGlb(bytes, medidas);
      expect(validacaoEscala).toBe("reprovada");
    }
  });

  it("acima de 15 MB é recusado antes de otimizar, mesmo que coubesse depois", async () => {
    const enviado = await escaneamento({ lado: 700, textura: await texturaGrande(1024) });
    expect(enviado.length).toBeGreaterThan(LIMITE_GLB_BYTES);
    await expect(otimizarGlb(enviado)).rejects.toThrow("GLB excede 15 MB.");
  });

  it("GLB comprimido (Draco) é recusado com o que fazer", async () => {
    const json = new TextEncoder().encode(JSON.stringify({
      asset: { version: "2.0" }, extensionsUsed: ["KHR_draco_mesh_compression"],
    }).padEnd(80, " "));
    const glb = new Uint8Array(12 + 8 + json.length);
    const dv = new DataView(glb.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, glb.length, true);
    dv.setUint32(12, json.length, true); dv.setUint32(16, 0x4e4f534a, true);
    glb.set(json, 20);
    await expect(otimizarGlb(glb)).rejects.toThrow(/veio comprimido.*Exporte de novo no app de escaneamento em GLB sem compressão/);
  });
});
