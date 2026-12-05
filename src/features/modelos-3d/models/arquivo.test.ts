import { Document, NodeIO } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";
import { LIMITE_GLB_BYTES, validarArquivo } from "./arquivo";
import { conferirDimensoes, medirModelo } from "./escala";
import { gerarPratoTeste } from "./prato-teste";

describe("publicação GLB", () => {
  it("serializa e valida o prato de 28 cm com marcas de teste", async () => {
    const doc = await validarArquivo(await new NodeIO().writeBinary(await gerarPratoTeste()));
    expect(conferirDimensoes(medirModelo(doc), { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 }).status)
      .toBe("validada-arquivo");
    const [no] = doc.getRoot().listNodes();
    expect(no.getName()).toContain("teste");
    expect(no.getMesh()?.listPrimitives()[1].getAttribute("POSITION")?.getCount()).toBe(16 * 6);
  });

  it("rejeita excesso de tamanho, assinatura, versão e comprimento inválidos", async () => {
    await expect(validarArquivo(new Uint8Array(LIMITE_GLB_BYTES + 1))).rejects.toThrow("15 MB");
    const bytes = await new NodeIO().writeBinary(await gerarPratoTeste());
    for (const campo of [0, 4, 8]) {
      const corrompido = bytes.slice();
      corrompido[campo] ^= 1;
      await expect(validarArquivo(corrompido)).rejects.toThrow("cabeçalho");
    }
  });

  it("rejeita textura com um eixo acima de 2048 px", async () => {
    const doc = new Document();
    // Cabeçalho PNG IHDR com largura de 2049 pixels, suficiente para a leitura de dimensões.
    const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 8, 1, 0, 0, 0, 1);
    doc.createBuffer();
    doc.createMaterial().setBaseColorTexture(doc.createTexture().setMimeType("image/png").setImage(png));
    await expect(validarArquivo(await new NodeIO().writeBinary(doc))).rejects.toThrow("2048 px");
  });
});
