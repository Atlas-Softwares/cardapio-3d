import "server-only";
import { createHash } from "node:crypto";
import { BlobNotFoundError, head, put } from "@vercel/blob";
import { interpretarChave, tiposArquivo, type Armazenamento } from "./local";

/** Adaptador que também sabe entregar o endereço direto do arquivo no provedor. */
export type ArmazenamentoComUrlDireta = Armazenamento & {
  /** Endereço do arquivo no provedor, ou null se a chave não existir. */
  urlDireta(chave: string): Promise<string | null>;
};

/** Erro com o mesmo código do disco para a rota tratar "não encontrado" de um jeito só. */
function naoEncontrado(chave: string) {
  return Object.assign(new Error(`Arquivo não encontrado: ${chave}`), { code: "ENOENT" });
}

/**
 * Armazenamento no Vercel Blob para produção (o disco das funções da Vercel não guarda arquivos).
 * DECISÃO: blobs públicos em caminhos impossíveis de adivinhar (dois UUIDs e o SHA-256 do
 * conteúdo). Quem decide o acesso continua sendo a rota /arquivos, que só revela o endereço
 * depois de conferir publicação ou sessão; o risco residual está em docs/seguranca.
 */
export function criarArmazenamentoBlob(token = process.env.BLOB_READ_WRITE_TOKEN): ArmazenamentoComUrlDireta {
  /** Aceita somente chaves emitidas pelo próprio adaptador. */
  function conferir(chave: string) {
    const partes = interpretarChave(chave);
    if (!partes) throw new Error("Chave de arquivo inválida.");
    return partes;
  }
  /** Consulta o endereço atual de uma chave conferida. */
  async function localizar(chave: string) {
    conferir(chave);
    try {
      return (await head(chave, { token })).url;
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
        access: "public", token, addRandomSuffix: false, allowOverwrite: true,
        contentType: tiposArquivo[extensao], cacheControlMaxAge: 31_536_000,
      });
      return chave;
    },
    async ler(chave) {
      const url = await localizar(chave);
      if (!url) throw naoEncontrado(chave);
      const resposta = await fetch(url, { cache: "no-store" });
      if (resposta.status === 404) throw naoEncontrado(chave);
      if (!resposta.ok) throw new Error(`Falha ao ler o arquivo (${resposta.status}).`);
      return new Uint8Array(await resposta.arrayBuffer());
    },
    url(chave) {
      conferir(chave);
      return `/arquivos/${chave}`;
    },
    urlDireta: localizar,
  };
}
