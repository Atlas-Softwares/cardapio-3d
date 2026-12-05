import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

// DECISÃO: limites de publicação, em bytes decimais e pixels.
export const LIMITE_GLB_BYTES = 15_000_000;
export const LIMITE_TEXTURA_PX = 2048;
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
    throw new Error("Use um GLB sem Draco, meshopt ou KTX2.");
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
