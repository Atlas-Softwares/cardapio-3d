import "server-only";
import { describe, expect, it } from "vitest";
import { validarUploadGlb, validarUploadUsdz } from "./validar-upload";

const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };

/** Encapsula payload JSON em um GLB v2 alinhado. */
function glbJson(json: object) {
  const conteudo = new TextEncoder().encode(JSON.stringify(json));
  const tamanho = Math.ceil(conteudo.length / 4) * 4;
  const bytes = new Uint8Array(20 + tamanho);
  const cabecalho = new DataView(bytes.buffer);
  cabecalho.setUint32(0, 0x46546c67, true);
  cabecalho.setUint32(4, 2, true);
  cabecalho.setUint32(8, bytes.length, true);
  cabecalho.setUint32(12, tamanho, true);
  cabecalho.setUint32(16, 0x4e4f534a, true);
  bytes.fill(0x20, 20);
  bytes.set(conteudo, 20);
  return bytes;
}

describe("validação de upload", () => {
  it("recusa GLB e USDZ sem assinatura", async () => {
    const bytes = new Uint8Array(64);
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/assinatura/);
    expect(() => validarUploadUsdz(bytes)).toThrow(/ZIP/);
  });

  it("recusa arquivos acima de 15 MB antes de analisá-los", async () => {
    const bytes = new Uint8Array(15_000_001);
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/15 MB/);
    expect(() => validarUploadUsdz(bytes)).toThrow(/15 MB/);
  });

  it("recusa GLB com imagem externa", async () => {
    const bytes = glbJson({ asset: { version: "2.0" }, images: [{ uri: "https://example.invalid/map.png" }] });
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/external|incorporar/i);
  });

  it("recusa assinatura ZIP isolada sem diretório válido", () => {
    expect(() => validarUploadUsdz(Uint8Array.of(0x50, 0x4b, 0x03, 0x04))).toThrow(/ZIP/);
  });
});
