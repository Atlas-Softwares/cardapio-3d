import "server-only";

import sharp from "sharp";

/** Lê e reencoda uma imagem de capa ou logo, limitando tamanho e resolução. */
export async function prepararImagem(arquivo: File) {
  if (!(arquivo instanceof Blob) || arquivo.size < 1 || arquivo.size > 5_000_000) {
    throw new Error("Envie uma imagem PNG, JPEG ou WebP de até 5 MB.");
  }
  try {
    const imagem = sharp(Buffer.from(await arquivo.arrayBuffer()), { limitInputPixels: 16_777_216 });
    const { format } = await imagem.metadata();
    if (format !== "png" && format !== "jpeg" && format !== "webp") throw new Error("Formato inválido.");
    return imagem.rotate().resize(2048, 2048, { fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
  } catch {
    throw new Error("Selecione uma imagem PNG, JPEG ou WebP válida.");
  }
}
