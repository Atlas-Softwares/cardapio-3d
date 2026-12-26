// Leitura de um GLB além das medidas: se ele veio do "Criar 3D com uma foto" do painel.
// Usado no navegador (leitor do editor) e no servidor (validação do envio). Só importa o
// núcleo do glTF-Transform: nada de @gltf-transform/functions no navegador (CSP).
import type { Document } from "@gltf-transform/core";

import type { DimensoesFisicas, LeituraArquivo } from "@/shared/types/modelo-3d";

/** Chave dos extras da cena que marca o GLB gerado a partir de uma foto. */
export const MARCA_PRATO_DA_FOTO = "cardapio3dPratoDaFoto";

/** Nome da textura do tampo nos GLBs gerados pela foto (marca dos arquivos anteriores à chave acima). */
export const TEXTURA_PRATO_DA_FOTO = "foto-do-prato";

/**
 * Diz se o GLB veio do "Criar 3D com uma foto": uma aproximação (formato do prato com a foto
 * por cima), não um escaneamento nem um modelo feito por um modelador.
 * A marca nos extras da cena sobrevive à calibração e à otimização do servidor; o nome da
 * textura reconhece os arquivos gerados antes dela.
 */
export function ehPratoDaFoto(doc: Document): boolean {
  const root = doc.getRoot();
  return root.listScenes().some((cena) => (cena.getExtras() as Record<string, unknown>)[MARCA_PRATO_DA_FOTO] === true) ||
    root.listTextures().some((textura) => textura.getName() === TEXTURA_PRATO_DA_FOTO);
}

/** Junta às medidas lidas a marca do prato da foto, quando houver. */
export function comOrigem(medidas: DimensoesFisicas, doc: Document): LeituraArquivo {
  return ehPratoDaFoto(doc) ? { ...medidas, pratoDaFoto: true } : medidas;
}

/** Campo do modelo do painel que marca o prato da foto (vazio quando o arquivo não veio dela). */
export function marcaDaFoto(leitura?: Partial<LeituraArquivo>): { pratoDaFoto?: true } {
  return leitura?.pratoDaFoto ? { pratoDaFoto: true } : {};
}
