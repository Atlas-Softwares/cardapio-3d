// Gera no navegador o GLB do "prato da foto": malha de prato com a foto no tampo.
// Sem servidor nem serviço pago: tudo roda no aparelho de quem cadastra.
import { Document, WebIO } from "@gltf-transform/core";
import { MARCA_PRATO_DA_FOTO, TEXTURA_PRATO_DA_FOTO } from "@/features/modelos-3d/models/leitura-arquivo";
import { gerarMalhaPrato, type MedidasPratoFoto } from "../models/prato-da-foto";

/** Círculo do prato na foto, em frações: centro na largura/altura e raio no menor lado. */
export type CirculoNaFoto = { x: number; y: number; raio: number };

/** Lado, em pixels, da textura do tampo (boa nitidez no AR e arquivo pequeno). */
export const LADO_TEXTURA = 1024;

/** Monta o GLB com a malha do prato e a foto (JPEG) como cor do material. */
export async function montarGlbDoPrato(medidas: MedidasPratoFoto, fotoJpeg: Uint8Array, nome = "prato-da-foto"): Promise<File> {
  const malha = gerarMalhaPrato(medidas);
  const documento = new Document();
  const buffer = documento.createBuffer();
  const acessor = (tipo: "VEC2" | "VEC3" | "SCALAR", dados: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>) =>
    documento.createAccessor().setType(tipo).setArray(dados).setBuffer(buffer);
  const textura = documento.createTexture(TEXTURA_PRATO_DA_FOTO).setImage(fotoJpeg).setMimeType("image/jpeg");
  // Louça e comida: sem metal, brilho moderado (a luz do ambiente HDR dá o reflexo).
  const material = documento.createMaterial("prato").setBaseColorTexture(textura).setMetallicFactor(0).setRoughnessFactor(0.55);
  const primitiva = documento.createPrimitive()
    .setAttribute("POSITION", acessor("VEC3", malha.posicoes))
    .setAttribute("NORMAL", acessor("VEC3", malha.normais))
    .setAttribute("TEXCOORD_0", acessor("VEC2", malha.uvs))
    .setIndices(acessor("SCALAR", malha.indices))
    .setMaterial(material);
  const no = documento.createNode("prato").setMesh(documento.createMesh("prato").addPrimitive(primitiva));
  // Marca o arquivo como aproximação: o painel avisa enquanto este for o modelo do prato.
  documento.createScene("cena").setExtras({ [MARCA_PRATO_DA_FOTO]: true }).addChild(no);
  const bytes = await new WebIO().writeBinary(documento);
  return new File([bytes as BlobPart], `${nome}.glb`, { type: "model/gltf-binary" });
}

/** Recorta o quadrado em volta do círculo do prato e devolve um JPEG de LADO_TEXTURA px. */
export async function recortarFoto(imagem: CanvasImageSource & { naturalWidth: number; naturalHeight: number }, circulo: CirculoNaFoto): Promise<Uint8Array> {
  const largura = imagem.naturalWidth;
  const altura = imagem.naturalHeight;
  const raioPx = circulo.raio * Math.min(largura, altura);
  const tela = document.createElement("canvas");
  tela.width = LADO_TEXTURA;
  tela.height = LADO_TEXTURA;
  const contexto = tela.getContext("2d");
  if (!contexto) throw new Error("Este navegador não conseguiu preparar a foto. Tente em outro navegador.");
  // Fora da foto (círculo perto da borda) fica escuro, em vez de transparente.
  contexto.fillStyle = "#1a1512";
  contexto.fillRect(0, 0, LADO_TEXTURA, LADO_TEXTURA);
  contexto.drawImage(imagem, circulo.x * largura - raioPx, circulo.y * altura - raioPx, 2 * raioPx, 2 * raioPx, 0, 0, LADO_TEXTURA, LADO_TEXTURA);
  const blob = await new Promise<Blob | null>((resolver) => tela.toBlob(resolver, "image/jpeg", 0.88));
  if (!blob) throw new Error("Não foi possível preparar a foto. Tente outra foto.");
  return new Uint8Array(await blob.arrayBuffer());
}
