import { WebIO, type Document, type JSONDocument } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { medirModelo } from "@/features/modelos-3d/models/escala";
import { comOrigem } from "@/features/modelos-3d/models/leitura-arquivo";

/** Limite de publicação do GLB e, por decisão, também do USDZ. */
const LIMITE_BYTES = 15_000_000;

/**
 * Maior textura aceita na escolha do arquivo. O servidor reduz para 2048 px ao salvar
 * (LIMITE_TEXTURA_ENVIO_PX em modelos-3d/models/arquivo.ts, que não pode vir para o navegador).
 */
const LIMITE_TEXTURA_PX = 4096;

/** Compressões excluídas pelo fluxo de publicação. */
const extensoesBloqueadas = new Set(["KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_texture_basisu"]);

/** Lê bytes do arquivo e oferece uma mensagem em português se o navegador falhar. */
async function lerBytes(arquivo: Blob) {
  try {
    return await arquivo.arrayBuffer();
  } catch {
    throw new Error("Não foi possível ler o arquivo selecionado.");
  }
}

/** Restringe a seleção ao formato e ao tamanho aceitos no painel. */
function validarSelecao(arquivo: File, formato: "GLB" | "USDZ") {
  if (!arquivo.name.toLowerCase().endsWith(`.${formato.toLowerCase()}`)) {
    throw new Error(`Selecione um arquivo .${formato.toLowerCase()}.`);
  }
  if (arquivo.size > LIMITE_BYTES) throw new Error(`O arquivo ${formato} excede 15 MB.`);
}

/** Valida e mede um GLB autocontido sem acessar recursos pela rede. */
export async function lerGlb(arquivo: File) {
  validarSelecao(arquivo, "GLB");
  const bytes = await lerBytes(arquivo);
  const cabecalho = new DataView(bytes);
  if (bytes.byteLength < 20 || cabecalho.getUint32(0, true) !== 0x46546c67 ||
      cabecalho.getUint32(4, true) !== 2 || cabecalho.getUint32(8, true) !== bytes.byteLength) {
    throw new Error("GLB inválido. Confira a assinatura glTF, a versão 2 e o tamanho do arquivo.");
  }

  const extensoes = ALL_EXTENSIONS.filter(({ EXTENSION_NAME }) =>
    !extensoesBloqueadas.has(EXTENSION_NAME));
  const io = new WebIO().registerExtensions(extensoes);
  let conteudo: JSONDocument;
  try {
    conteudo = await io.binaryToJSON(new Uint8Array(bytes));
  } catch {
    throw new Error("Não foi possível ler o GLB. Exporte novamente com buffers e texturas incorporados.");
  }
  const { json } = conteudo;
  if (json.asset?.version !== "2.0") throw new Error("O conteúdo do GLB deve ser glTF 2.0.");
  if ([...(json.buffers ?? []), ...(json.images ?? [])].some(({ uri }) => uri !== undefined)) {
    throw new Error("O GLB deve incorporar buffers e texturas no arquivo.");
  }
  const suportadas = new Set(extensoes.map(({ EXTENSION_NAME }) => EXTENSION_NAME));
  if (json.extensionsUsed?.some((ext) => extensoesBloqueadas.has(ext)) ||
    json.extensionsRequired?.some((ext) => !suportadas.has(ext))) {
    // Mesma mensagem de MENSAGEM_GLB_COMPRIMIDO (modelos-3d/models/arquivo.ts, só do servidor).
    throw new Error(json.extensionsUsed?.some((ext) => extensoesBloqueadas.has(ext))
      ? "Este GLB veio comprimido (Draco, meshopt ou KTX2), e o cardápio não consegue abrir esse formato. Exporte de novo no app de escaneamento em GLB sem compressão: desligue a compressão de malha e de textura nas opções de exportação, se houver."
      : "O GLB usa uma extensão incompatível. Exporte de novo sem extensões extras.");
  }

  let documento: Document;
  try {
    documento = await io.readJSON(conteudo);
  } catch {
    throw new Error("Não foi possível carregar a geometria ou as texturas do GLB.");
  }
  for (const textura of documento.getRoot().listTextures()) {
    const tamanho = textura.getSize();
    if (!tamanho || tamanho.some((px) => !Number.isFinite(px) || px <= 0 || px > LIMITE_TEXTURA_PX)) {
      throw new Error(`O GLB contém uma textura inválida ou acima de ${LIMITE_TEXTURA_PX} px.`);
    }
  }
  return comOrigem(medirModelo(documento), documento);
}

/** Confere a extensão, o limite e a assinatura ZIP esperada do USDZ. */
export async function validarUsdz(arquivo: File) {
  validarSelecao(arquivo, "USDZ");
  const bytes = new Uint8Array(await lerBytes(arquivo.slice(0, 4)));
  if (bytes.length !== 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b ||
      bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new Error("USDZ inválido. Selecione um pacote USDZ com assinatura ZIP.");
  }
}
