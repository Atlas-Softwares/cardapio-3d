import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
// Import circular seguro: blob.ts só usa interpretarChave e tiposArquivo dentro de funções.
import { criarArmazenamentoBlob } from "./blob";

/** Formatos de arquivos servidos pelo adaptador. */
export const tiposArquivo = {
  glb: "model/gltf-binary",
  usdz: "model/vnd.usdz+zip",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const;

/** Extensões que o armazenamento pode gerar. */
export type ExtensaoArquivo = keyof typeof tiposArquivo;

/** Contrato de armazenamento para trocar disco por outro provedor. */
export interface Armazenamento {
  /** Guarda bytes sob uma chave versionada pelo conteúdo. */
  salvar(restauranteId: string, produtoId: string, extensao: ExtensaoArquivo, bytes: Uint8Array): Promise<string>;
  /** Lê somente chaves no formato gerado pelo adaptador. */
  ler(chave: string): Promise<Uint8Array<ArrayBuffer>>;
  /** Monta uma URL de entrega pública para a chave. */
  url(chave: string): string;
  /** Apaga chaves emitidas pelo adaptador; chave já ausente não é erro. */
  remover(chaves: string[]): Promise<void>;
}

const uuid = "[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}";
const formatoChave = new RegExp(`^(${uuid})/(${uuid})/[a-f0-9]{64}\\.(glb|usdz|png|jpe?g|webp)$`);

/** Extrai os identificadores de uma chave versionada válida. */
export function interpretarChave(chave: string) {
  const partes = formatoChave.exec(chave);
  if (!partes) return null;
  const [, restauranteId, produtoId, extensao] = partes;
  return { restauranteId, produtoId, extensao: extensao as ExtensaoArquivo };
}

/** Instancia o adaptador local com gravação atômica dentro do diretório de dados. */
export function criarArmazenamentoLocal(raiz = resolve(".dados/arquivos")): Armazenamento {
  /** Resolve somente chaves emitidas pelo armazenamento. */
  function caminho(chave: string) {
    if (!interpretarChave(chave)) throw new Error("Chave de arquivo inválida.");
    return resolve(raiz, chave);
  }
  return {
    async salvar(restauranteId, produtoId, extensao, bytes) {
      const hash = createHash("sha256").update(bytes).digest("hex");
      const chave = `${restauranteId}/${produtoId}/${hash}.${extensao}`;
      const destino = caminho(chave);
      await mkdir(dirname(destino), { recursive: true });
      const temporario = `${destino}.${randomUUID()}.tmp`;
      try {
        await writeFile(temporario, bytes, { flag: "wx" });
        await rename(temporario, destino);
      } finally {
        await rm(temporario, { force: true });
      }
      return chave;
    },
    ler(chave) {
      return readFile(caminho(chave));
    },
    url(chave) {
      if (!interpretarChave(chave)) throw new Error("Chave de arquivo inválida.");
      return `/arquivos/${chave}`;
    },
    async remover(chaves) {
      // Confere todas antes de apagar qualquer uma.
      const caminhos = chaves.map(caminho);
      await Promise.all(caminhos.map((destino) => rm(destino, { force: true })));
    },
  };
}

/** Escolhe o provedor: Vercel Blob quando o token existe (produção), disco no resto. */
export const armazenamento: Armazenamento = process.env.BLOB_READ_WRITE_TOKEN
  ? criarArmazenamentoBlob()
  : criarArmazenamentoLocal();
