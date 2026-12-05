// @vitest-environment node
import sharp from "sharp";
import { expect, it } from "vitest";
import { prepararImagem } from "./imagem";

it("reencoda PNG em WebP e limita a maior dimensão a 2048 px", async () => {
  const png = await sharp({ create: { width: 2400, height: 120, channels: 3, background: "#ffffff" } }).png().toBuffer();
  const webp = await prepararImagem(new File([new Uint8Array(png)], "capa.png", { type: "image/png" }));
  expect(await sharp(webp).metadata()).toMatchObject({ format: "webp", width: 2048, height: 102 });
});

it.each([0, 5_000_001])("recusa imagem com %i bytes antes de decodificar", async (tamanho) => {
  await expect(prepararImagem(new File([new Uint8Array(tamanho)], "capa.png"))).rejects.toThrow(/até 5 MB/);
});

it("recusa formato incompatível e imagem ilegível", async () => {
  const gif = await sharp({ create: { width: 1, height: 1, channels: 3, background: "#ffffff" } }).gif().toBuffer();
  await expect(prepararImagem(new File([new Uint8Array(gif)], "capa.gif"))).rejects.toThrow(/válida/);
  await expect(prepararImagem(new File(["dados inválidos"], "capa.png"))).rejects.toThrow(/válida/);
});
