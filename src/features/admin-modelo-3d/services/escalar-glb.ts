// Reescala no navegador o GLB enviado (escaneado pelo celular) para o tamanho real do prato.
// O AR usa ar-scale="fixed": o tamanho na mesa é o do próprio arquivo, então a calibração
// grava a escala no GLB (e não num campo à parte).
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { apoiarNaMesa, escalarModelo } from "@/features/modelos-3d/models/escala";

/** Devolve um novo arquivo .glb com a escala uniforme aplicada e a base apoiada na mesa (Y = 0). */
export async function escalarGlb(arquivo: File, fator: number): Promise<File> {
  const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
  let bytes: Uint8Array;
  try {
    const documento = await io.readBinary(new Uint8Array(await arquivo.arrayBuffer()));
    bytes = await io.writeBinary(apoiarNaMesa(escalarModelo(documento, fator)));
  } catch {
    throw new Error("Não foi possível ajustar o tamanho do arquivo. Exporte o GLB de novo e tente outra vez.");
  }
  const nome = arquivo.name.replace(/\.glb$/i, "") + "-calibrado.glb";
  return new File([bytes as BlobPart], nome, { type: "model/gltf-binary" });
}
