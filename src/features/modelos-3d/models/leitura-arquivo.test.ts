import { Document, NodeIO } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";

import { comOrigem, ehPratoDaFoto, MARCA_PRATO_DA_FOTO, marcaDaFoto, TEXTURA_PRATO_DA_FOTO } from "./leitura-arquivo";

const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 6.5 };

/** Documento com uma cena vazia e, opcionalmente, a marca nos extras ou a textura da foto. */
function documento({ marca = false, textura = "" } = {}) {
  const doc = new Document();
  const cena = doc.createScene("cena");
  if (marca) cena.setExtras({ [MARCA_PRATO_DA_FOTO]: true });
  if (textura) doc.createTexture(textura);
  return doc;
}

describe("leitura do arquivo: prato da foto", () => {
  it("reconhece a marca nos extras da cena e a textura dos arquivos antigos", () => {
    expect(ehPratoDaFoto(documento({ marca: true }))).toBe(true);
    expect(ehPratoDaFoto(documento({ textura: TEXTURA_PRATO_DA_FOTO }))).toBe(true);
    expect(ehPratoDaFoto(documento({ textura: "foto" }))).toBe(false);
    expect(ehPratoDaFoto(documento())).toBe(false);
  });

  it("a marca é só true: outro valor nos extras não conta", () => {
    const doc = documento();
    doc.getRoot().listScenes()[0].setExtras({ [MARCA_PRATO_DA_FOTO]: "sim" });
    expect(ehPratoDaFoto(doc)).toBe(false);
  });

  it("junta a marca às medidas só quando o arquivo veio da foto", () => {
    expect(comOrigem(medidas, documento({ marca: true }))).toEqual({ ...medidas, pratoDaFoto: true });
    expect(comOrigem(medidas, documento())).toBe(medidas);
    expect(marcaDaFoto({ ...medidas, pratoDaFoto: true })).toEqual({ pratoDaFoto: true });
    expect(marcaDaFoto(medidas)).toEqual({});
    expect(marcaDaFoto(undefined)).toEqual({});
  });

  it("a marca sobrevive a gravar e ler o GLB", async () => {
    const io = new NodeIO();
    expect(ehPratoDaFoto(await io.readBinary(await io.writeBinary(documento({ marca: true }))))).toBe(true);
  });
});
