import "server-only";
import { createHash } from "node:crypto";
import { BlobNotFoundError, del, get, put } from "@vercel/blob";
import { lerFluxo } from "./fluxo";
import { interpretarChave, tiposArquivo, type Armazenamento } from "./local";

/** Arquivo aberto para entrega em fluxo, sem carregar tudo na memória. */
export type ArquivoAberto = {
  /** Conteúdo em fluxo. */
  fluxo: ReadableStream<Uint8Array>;
  /** Tamanho em bytes. */
  tamanho: number;
};

/** Adaptador que também entrega o arquivo em fluxo. */
export type ArmazenamentoEmFluxo = Armazenamento & {
  /** Abre a chave para a rota repassar em fluxo, ou null se não existir. */
  abrir(chave: string): Promise<ArquivoAberto | null>;
};

/** Erro com o mesmo código do disco para a rota tratar "não encontrado" de um jeito só. */
function naoEncontrado(chave: string) {
  return Object.assign(new Error(`Arquivo não encontrado: ${chave}`), { code: "ENOENT" });
}

/**
 * Armazenamento no Vercel Blob para produção (o disco das funções da Vercel não guarda arquivos).
 * DECISÃO: store privado. Só a rota /arquivos lê com o token, depois de conferir publicação
 * ou sessão, e repassa em fluxo; nenhum endereço do provedor chega ao navegador.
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
  };
}
