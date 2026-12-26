import { File as ArquivoNode } from "node:buffer";
import { Document, WebIO, type JSONDocument } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";
import { lerGlb, validarUsdz } from "./leitor-modelo";

/** Usa as APIs de leitura de Blob ausentes no File do jsdom. */
function arquivoEmMemoria(partes: ConstructorParameters<typeof ArquivoNode>[0], nome: string): File {
  return new ArquivoNode(partes, nome) as unknown as File;
}

/** Serializa um GLB com JSON e um chunk binário opcional, ambos alinhados a quatro bytes. */
function glb(json: JSONDocument["json"], bin = new Uint8Array(0), assinatura = 0x46546c67, versao = 2) {
  const conteudo = new TextEncoder().encode(JSON.stringify(json));
  const tamanhoJson = Math.ceil(conteudo.length / 4) * 4;
  const tamanhoBin = Math.ceil(bin.length / 4) * 4;
  const bytes = new ArrayBuffer(20 + tamanhoJson + (tamanhoBin ? 8 + tamanhoBin : 0));
  const cabecalho = new DataView(bytes);
  const dados = new Uint8Array(bytes);
  cabecalho.setUint32(0, assinatura, true);
  cabecalho.setUint32(4, versao, true);
  cabecalho.setUint32(8, bytes.byteLength, true);
  cabecalho.setUint32(12, tamanhoJson, true);
  cabecalho.setUint32(16, 0x4e4f534a, true);
  dados.fill(0x20, 20, 20 + tamanhoJson);
  dados.set(conteudo, 20);
  if (tamanhoBin) {
    const inicio = 20 + tamanhoJson;
    cabecalho.setUint32(inicio, tamanhoBin, true);
    cabecalho.setUint32(inicio + 4, 0x004e4942, true);
    dados.set(bin, inicio + 8);
  }
  return arquivoEmMemoria([dados], "prato.glb");
}

const asset = { version: "2.0" };

describe("lerGlb", () => {
  it("mede a geometria de um GLB criado em memória", async () => {
    const doc = new Document();
    const posicoes = doc.createAccessor().setType("VEC3").setBuffer(doc.createBuffer())
      .setArray(new Float32Array([0, 0, 0, 0.25, 0.125, 0.5, 0, 0, 0.5]));
    const malha = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", posicoes));
    doc.createScene().addChild(doc.createNode().setMesh(malha));
    const bytes = Uint8Array.from(await new WebIO().writeBinary(doc));
    await expect(lerGlb(arquivoEmMemoria([bytes], "prato.glb"))).resolves.toEqual({
      larguraCm: 25,
      profundidadeCm: 50,
      alturaCm: 12.5,
    });
  });

  it("rejeita assinatura inválida", async () => {
    await expect(lerGlb(glb({ asset }, undefined, 0))).rejects.toThrow(/assinatura glTF/);
  });

  it("rejeita a versão 1 no cabeçalho", async () => {
    await expect(lerGlb(glb({ asset }, undefined, 0x46546c67, 1))).rejects.toThrow(/versão 2/);
  });

  it("rejeita a versão 1.0 no JSON", async () => {
    await expect(lerGlb(glb({ asset: { version: "1.0" } }))).rejects.toThrow(/conteúdo.*glTF 2\.0/);
  });

  it("rejeita URI externa", async () => {
    const arquivo = glb({ asset, images: [{ uri: "https://example.invalid/textura.png" }] });
    await expect(lerGlb(arquivo)).rejects.toThrow(/incorporad/);
  });

  it.each(["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu"])(
    "rejeita a extensão bloqueada %s",
    async (extensao) => {
      await expect(lerGlb(glb({ asset, extensionsUsed: [extensao] }))).rejects.toThrow(/veio comprimido \(Draco, meshopt ou KTX2\).*GLB sem compressão/);
    },
  );

  it("rejeita textura de 4097 px (o servidor só reduz até 4096)", async () => {
    // Cabeçalho PNG com IHDR de 4097 por 1 px, suficiente para medir a textura.
    const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13,
      73, 72, 68, 82, 0, 0, 16, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0);
    const arquivo = glb({
      asset,
      buffers: [{ byteLength: png.length }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: png.length }],
      images: [{ bufferView: 0, mimeType: "image/png" }],
      textures: [{ source: 0 }],
    }, png);
    await expect(lerGlb(arquivo)).rejects.toThrow(/acima de 4096 px/);
  });
});

describe("validarUsdz", () => {
  it("rejeita arquivo sem a assinatura PK", async () => {
    await expect(validarUsdz(arquivoEmMemoria(["ABCD"], "prato.usdz"))).rejects.toThrow(/assinatura ZIP/);
  });
});
