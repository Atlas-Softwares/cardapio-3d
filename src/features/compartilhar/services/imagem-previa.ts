import "server-only";

// Lê a foto do prato (ou o logo) para dentro da imagem de prévia, sem expor o provedor.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { armazenamento } from "@/server/armazenamento/local";
import { arquivoPublicado } from "@/server/armazenamento/publicacao";

/** Tamanho em que a imagem entra na prévia, sem distorcer. */
export type MedidaPrevia = {
  /** Largura em pixels. */
  largura: number;
  /** Altura em pixels. */
  altura: number;
  /** "cover" corta para preencher (foto); "contain" cabe inteira (logo). Padrão: cover. */
  ajuste?: "cover" | "contain";
  /** Cor que preenche a transparência e as sobras do "contain". Padrão: branco. */
  fundo?: string;
};

/** Arquivos da pasta `public` aceitos (demonstrações): só caminhos simples de imagem. */
const ARQUIVO_PUBLICO = /^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:svg|png|jpe?g|webp)$/i;

/** Prefixo das fotos enviadas pelo painel (disco local ou Vercel Blob privado). */
const PREFIXO_ARQUIVOS = "/arquivos/";

/** Busca os bytes da imagem; só fotos publicadas ou arquivos da pasta `public`. */
async function lerBytes(url: string): Promise<Uint8Array | null> {
  if (url.startsWith(PREFIXO_ARQUIVOS)) {
    const chave = url.slice(PREFIXO_ARQUIVOS.length);
    // Mesma regra da rota /arquivos: rascunho ou restaurante não publicado não entra na prévia.
    if (!(await arquivoPublicado(chave))) return null;
    return armazenamento.ler(chave);
  }
  // DECISÃO: endereços externos não são baixados (a prévia não faz pedidos a terceiros).
  if (!ARQUIVO_PUBLICO.test(url) || url.includes("..")) return null;
  return readFile(join(process.cwd(), "public", url));
}

/**
 * Converte a imagem para JPEG no tamanho da prévia e devolve como `data:` URL.
 * O gerador da prévia não lê WebP (formato das fotos enviadas), e SVG vira bitmap aqui.
 * Qualquer falha devolve `null`: a prévia sai sem a foto, mas sai.
 */
export async function imagemParaPrevia(url: string | undefined, medida: MedidaPrevia): Promise<string | null> {
  if (!url) return null;
  try {
    const bytes = await lerBytes(url);
    if (!bytes) return null;
    const jpeg = await sharp(bytes, { limitInputPixels: 16_777_216 })
      .resize(medida.largura, medida.altura, { fit: medida.ajuste ?? "cover", background: medida.fundo ?? "#ffffff" })
      .flatten({ background: medida.fundo ?? "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}
