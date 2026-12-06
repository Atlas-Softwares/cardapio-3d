import "server-only";
import { createHash } from "node:crypto";
import { BlobNotFoundError, del, get, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { lerFluxo } from "./fluxo";
import { interpretarChave, tiposArquivo, type Armazenamento } from "./local";

/** Arquivo aberto para entrega em fluxo, sem carregar tudo na memória. */
export type ArquivoAberto = {
  /** Conteúdo em fluxo. */
  fluxo: ReadableStream<Uint8Array>;
  /** Tamanho em bytes. */
  tamanho: number;
};

/** Arquivo grande demais para a resposta da função: a rota redireciona para o Blob. */
export type ArquivoAssinado = {
  /** URL assinada de leitura, só deste arquivo e por pouco tempo. */
  urlAssinada: string;
  /** Tamanho em bytes. */
  tamanho: number;
};

/** Como a rota /arquivos entrega um arquivo: em fluxo ou por redirecionamento. */
export type Entrega = ArquivoAberto | ArquivoAssinado;

/** Adaptador que também entrega o arquivo em fluxo. */
export type ArmazenamentoEmFluxo = Armazenamento & {
  /** Abre a chave para a rota repassar em fluxo, ou null se não existir. */
  abrir(chave: string): Promise<ArquivoAberto | null>;
  /** Abre a chave para a rota: em fluxo até o limite, ou com URL assinada acima dele. */
  entregar(chave: string, agora?: Date): Promise<Entrega | null>;
};

/**
 * Acima deste tamanho a rota não repassa o arquivo em fluxo.
 * DECISÃO: 4 MB, com folga abaixo do limite de 4,5 MB da resposta das funções da Vercel.
 * Modelos 3D vão até 15 MB e imagens até 5 MB: os maiores são entregues por URL assinada.
 */
export const LIMITE_FLUXO_BYTES = 4 * 1024 * 1024;

/** Validade da URL assinada (5 minutos): o visualizador baixa o arquivo logo depois do redirecionamento. */
export const VALIDADE_URL_ASSINADA_MS = 5 * 60_000;

/** Sufixo do host das URLs assinadas do store privado (`<storeId>.private.blob.vercel-storage.com`). */
export const HOST_BLOB_PRIVADO = ".private.blob.vercel-storage.com";

/** Erro com o mesmo código do disco para a rota tratar "não encontrado" de um jeito só. */
function naoEncontrado(chave: string) {
  return Object.assign(new Error(`Arquivo não encontrado: ${chave}`), { code: "ENOENT" });
}

/**
 * Armazenamento no Vercel Blob para produção (o disco das funções da Vercel não guarda arquivos).
 * DECISÃO: store privado. Só a rota /arquivos lê com o token, depois de conferir publicação
 * ou sessão, e repassa em fluxo. Acima de LIMITE_FLUXO_BYTES ela redireciona para uma URL
 * assinada de poucos minutos, só daquele arquivo: o endereço do provedor chega ao navegador
 * apenas nesse caso, e o token de escrita nunca.
 */
export function criarArmazenamentoBlob(token = process.env.BLOB_READ_WRITE_TOKEN): ArmazenamentoEmFluxo {
  /** Aceita somente chaves emitidas pelo próprio adaptador. */
  function conferir(chave: string) {
    if (!interpretarChave(chave)) throw new Error("Chave de arquivo inválida.");
  }
  /** Abre uma chave conferida. */
  async function abrir(chave: string): Promise<ArquivoAberto | null> {
    conferir(chave);
    try {
      const resultado = await get(chave, { access: "private", token });
      if (!resultado || resultado.statusCode !== 200) return null;
      return { fluxo: resultado.stream, tamanho: resultado.blob.size };
    } catch (erro) {
      if (erro instanceof BlobNotFoundError) return null;
      throw erro;
    }
  }
  /**
   * Entrega uma chave conferida. Até o limite, segue em fluxo; acima dele, fecha o fluxo e
   * emite uma URL assinada de leitura (operação get) que vale só para este pathname e por
   * poucos minutos. Chame só depois de conferir publicação ou sessão, como no fluxo.
   */
  async function entregar(chave: string, agora = new Date()): Promise<Entrega | null> {
    const aberto = await abrir(chave);
    if (!aberto || aberto.tamanho <= LIMITE_FLUXO_BYTES) return aberto;
    await aberto.fluxo.cancel().catch(() => undefined);
    const validUntil = agora.getTime() + VALIDADE_URL_ASSINADA_MS;
    const assinatura = await issueSignedToken({ token, pathname: chave, operations: ["get"], validUntil });
    const { presignedUrl } = await presignUrl(assinatura, { operation: "get", pathname: chave, access: "private", validUntil });
    // A CSP só libera o host privado do Blob: qualquer outro endereço é erro de configuração.
    const destino = new URL(presignedUrl);
    if (destino.protocol !== "https:" || !destino.hostname.endsWith(HOST_BLOB_PRIVADO)) {
      throw new Error("URL assinada fora do Blob privado.");
    }
    return { urlAssinada: destino.toString(), tamanho: aberto.tamanho };
  }
  return {
    async salvar(restauranteId, produtoId, extensao, bytes) {
      const hash = createHash("sha256").update(bytes).digest("hex");
      const chave = `${restauranteId}/${produtoId}/${hash}.${extensao}`;
      conferir(chave);
      // O conteúdo define a chave: regravar a mesma chave grava os mesmos bytes.
      await put(chave, Buffer.from(bytes), {
        access: "private", token, addRandomSuffix: false, allowOverwrite: true, contentType: tiposArquivo[extensao],
      });
      return chave;
    },
    async ler(chave) {
      const aberto = await abrir(chave);
      if (!aberto) throw naoEncontrado(chave);
      return lerFluxo(aberto.fluxo);
    },
    url(chave) {
      conferir(chave);
      return `/arquivos/${chave}`;
    },
    async remover(chaves) {
      chaves.forEach(conferir);
      if (!chaves.length) return;
      try {
        // Uma chamada para o lote inteiro; o provedor não reclama de chave já apagada.
        await del(chaves, { token });
      } catch (erro) {
        if (!(erro instanceof BlobNotFoundError)) throw erro;
      }
    },
    abrir,
    entregar,
  };
}
