import { NodeIO, TextureChannel, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compressTexture, getTextureChannelMask, listTextureSlots } from "@gltf-transform/functions";

// DECISÃO: limites de publicação, em bytes decimais e pixels.
export const LIMITE_GLB_BYTES = 15_000_000;
export const LIMITE_TEXTURA_PX = 2048;
// DECISÃO: no envio pelo painel, aceita texturas de até 4096 px (16,7 milhões de pixels,
// o mesmo teto das fotos); o servidor reduz para 2048 px antes de publicar.
export const LIMITE_TEXTURA_ENVIO_PX = 4096;
const slotsJpeg = ["baseColorTexture", "occlusionTexture", "metallicRoughnessTexture"];
/** Mensagem para GLB com Draco, meshopt ou KTX2 (igual à do leitor do navegador). */
export const MENSAGEM_GLB_COMPRIMIDO =
  "Este GLB veio comprimido (Draco, meshopt ou KTX2), e o cardápio não consegue abrir esse formato. Exporte de novo no app de escaneamento em GLB sem compressão: desligue a compressão de malha e de textura nas opções de exportação, se houver.";
const extensoesBloqueadas = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu"];

/** Lê um GLB v2 autocontido sem resolver arquivos externos. */
export async function lerModelo(bytes: Uint8Array) {
  const cabecalho = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || cabecalho.getUint32(0, true) !== 0x46546c67 ||
      cabecalho.getUint32(4, true) !== 2 || cabecalho.getUint32(8, true) !== bytes.length) {
    throw new Error("GLB inválido: assinatura glTF, versão 2 ou tamanho do cabeçalho incorreto.");
  }
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const json = await io.binaryToJSON(bytes);
  if (json.json.asset?.version !== "2.0") throw new Error("O conteúdo deve ser glTF 2.0.");
  if ([...(json.json.buffers ?? []), ...(json.json.images ?? [])].some(({ uri }) => uri !== undefined)) {
    throw new Error("O GLB deve incorporar buffers e texturas no binário.");
  }
  if (json.json.extensionsUsed?.some((ext) => extensoesBloqueadas.includes(ext))) {
    // Apps de escaneamento costumam exportar comprimido: a mensagem diz o que fazer, não só o que falta.
    throw new Error(MENSAGEM_GLB_COMPRIMIDO);
  }
  return io.readJSON(json);
}

/** Valida a estrutura do GLB e os limites de publicação sem alterar os bytes. */
export async function validarArquivo(bytes: Uint8Array) {
  if (bytes.length > LIMITE_GLB_BYTES) throw new Error("GLB excede 15 MB.");
  const doc = await lerModelo(bytes);
  for (const [indice, textura] of doc.getRoot().listTextures().entries()) {
    const tamanho = textura.getSize();
    if (!tamanho || tamanho.some((eixo) => !Number.isFinite(eixo) || eixo <= 0 || eixo > LIMITE_TEXTURA_PX)) {
      throw new Error(`Textura ${textura.getName() || indice + 1} inválida ou acima de ${LIMITE_TEXTURA_PX} px.`);
    }
  }
  return doc;
}

/** Redimensiona as texturas do documento e, se solicitado, converte mapas compatíveis para JPEG. */
export async function otimizarTexturas(doc: Document, maximo: number, jpeg: boolean) {
  if (!Number.isInteger(maximo) || maximo < 1 || maximo > LIMITE_TEXTURA_PX) {
    throw new Error(`Informe --textura-max como inteiro entre 1 e ${LIMITE_TEXTURA_PX}.`);
  }

  const { default: sharp } = await import("sharp");
  for (const textura of doc.getRoot().listTextures()) {
    const resize = textura.getSize()?.some((eixo) => eixo > maximo) ? [maximo, maximo] as const : undefined;
    const slots = listTextureSlots(textura);
    const converter = jpeg && textura.getMimeType() !== "image/jpeg" && slots.length > 0 &&
      slots.every((slot) => slotsJpeg.includes(slot)) && !(getTextureChannelMask(textura) & TextureChannel.A);
    if (resize || converter) {
      await compressTexture(textura, {
        encoder: sharp,
        resize: resize && [...resize],
        // DECISÃO: preserva os canais de cor e ORM com JPEG em alta qualidade e sem subamostragem.
        ...(converter && { targetFormat: "jpeg", quality: 90, chromaSubsampling: "4:4:4" }),
      });
    }
  }
}
