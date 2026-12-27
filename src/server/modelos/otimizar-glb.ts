import "server-only";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune } from "@gltf-transform/functions";
import { apoiarNaMesa, estaApoiadoNaMesa } from "../../features/modelos-3d/models/escala";
import {
  LIMITE_GLB_BYTES, LIMITE_TEXTURA_ENVIO_PX, LIMITE_TEXTURA_PX, lerModelo, otimizarTexturas, validarArquivo,
} from "../../features/modelos-3d/models/arquivo";

/** Resultado da otimização: os bytes publicados e os tamanhos antes e depois. */
export type GlbOtimizado = {
  /** GLB que vai para o armazenamento. */
  bytes: Uint8Array;
  /** Tamanho recebido, em bytes. */
  bytesAntes: number;
  /** Tamanho publicado, em bytes. */
  bytesDepois: number;
  /** Quantas texturas foram reduzidas para caber em 2048 px. */
  texturasReduzidas: number;
  /** Se a base foi levada para a mesa (Y = 0) e centralizada, por estar fora dela no arquivo enviado. */
  baseAjustada: boolean;
};

/**
 * Otimiza no servidor o GLB enviado pelo painel, antes de medir e publicar:
 * - dedup: junta acessores, malhas, materiais e texturas repetidos;
 * - prune: tira o que nenhuma cena usa e troca textura de uma cor só pelo fator de cor equivalente;
 * - texturas acima de 2048 px são reduzidas (mantendo a proporção e o formato original);
 * - base fora da mesa (flutuando ou abaixo de Y = 0) ou fora do centro é levada para Y = 0 e
 *   centralizada em X e Z (ESCOPO §3 e §6: nem flutuar nem atravessar a mesa). Só translada.
 * A geometria não muda de tamanho, então as medidas do prato (e a escala no AR) continuam as mesmas.
 * DECISÃO: sem Draco nem meshopt. O model-viewer só decodifica esses formatos com scripts
 * baixados de CDN (gstatic/unpkg), que a CSP do site bloqueia (script-src 'self'), e o Quick
 * Look do iPhone não lê nenhum dos dois; publicar comprimido quebraria o 3D no cardápio.
 * DECISÃO: as texturas mantêm o formato (sem converter para JPEG) para não mudar a aparência
 * da comida; a conversão continua disponível no script de preparo (scripts/modelos).
 * DECISÃO: se o arquivo já era publicável e a otimização não o deixou menor, publica o original.
 * `limiteEntrada` só existe para medir entradas maiores (scripts/modelos/medir-ram.mjs); o envio
 * do painel usa sempre o padrão de 15 MB.
 */
export async function otimizarGlb(bytes: Uint8Array, limiteEntrada = LIMITE_GLB_BYTES): Promise<GlbOtimizado> {
  if (bytes.length > limiteEntrada) throw new Error("GLB excede 15 MB.");
  const doc = await lerModelo(bytes);

  const texturas = doc.getRoot().listTextures();
  for (const [indice, textura] of texturas.entries()) {
    const tamanho = textura.getSize();
    if (!tamanho || tamanho.some((eixo) => !Number.isFinite(eixo) || eixo <= 0 || eixo > LIMITE_TEXTURA_ENVIO_PX)) {
      throw new Error(`Textura ${textura.getName() || indice + 1} inválida ou acima de ${LIMITE_TEXTURA_ENVIO_PX} px.`);
    }
  }
  const grandes = texturas.filter((textura) => textura.getSize()!.some((eixo) => eixo > LIMITE_TEXTURA_PX)).length;

  await doc.transform(dedup(), prune());
  const baseAjustada = !estaApoiadoNaMesa(doc);
  if (baseAjustada) apoiarNaMesa(doc);
  await otimizarTexturas(doc, LIMITE_TEXTURA_PX, false);
  const otimizado = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);

  const original = !baseAjustada && grandes === 0 && otimizado.length >= bytes.length
    ? await validarArquivo(bytes).then(() => true, () => false)
    : false;
  const publicado = original ? bytes : otimizado;
  return { bytes: publicado, bytesAntes: bytes.length, bytesDepois: publicado.length, texturasReduzidas: grandes, baseAjustada };
}
