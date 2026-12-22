import { describe, expect, it } from "vitest";
import { escalarGlb } from "./escalar-glb";
import { lerGlb } from "./leitor-modelo";
import { montarGlbDoPrato } from "./prato-da-foto";

// JPEG mínimo como o do canvas (SOI + APP0 JFIF + SOF0 de 1024 x 1024 + EOI): basta para medir a textura.
const jpeg = Uint8Array.of(0xff, 0xd8,
  0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x00, 0x04, 0x00, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  0xff, 0xd9);

describe("prato da foto: GLB", () => {
  it("gera um GLB que o leitor do painel aceita, com as medidas informadas", async () => {
    const arquivo = await montarGlbDoPrato({ diametroCm: 28, alturaPratoCm: 2.5, alturaComidaCm: 4 }, jpeg, "risoto-da-foto");
    expect(arquivo.name).toBe("risoto-da-foto.glb");
    expect(arquivo.type).toBe("model/gltf-binary");
    const medidas = await lerGlb(arquivo);
    expect(medidas.larguraCm).toBeCloseTo(28, 1);
    expect(medidas.profundidadeCm).toBeCloseTo(28, 1);
    expect(medidas.alturaCm).toBeCloseTo(6.5, 1);
  });

  it("sai marcado como prato da foto (aproximação), e a marca passa pela calibração", async () => {
    const arquivo = await montarGlbDoPrato({ diametroCm: 28, alturaPratoCm: 2.5, alturaComidaCm: 4 }, jpeg);
    expect((await lerGlb(arquivo)).pratoDaFoto).toBe(true);
    const calibrado = await escalarGlb(arquivo, 0.9);
    const medidas = await lerGlb(calibrado);
    expect(medidas.pratoDaFoto).toBe(true);
    expect(medidas.larguraCm).toBeCloseTo(25.2, 1);
  });
});
