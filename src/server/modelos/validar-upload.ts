import "server-only";
import { conferirDimensoes, medirModelo } from "../../features/modelos-3d/models/escala";
import { comOrigem } from "../../features/modelos-3d/models/leitura-arquivo";
import { LIMITE_GLB_BYTES, validarArquivo } from "../../features/modelos-3d/models/arquivo";
import type { DimensoesFisicas } from "../../shared/types/modelo-3d";

// DECISÃO: os modelos publicados podem ocupar até 15 MB e ter até 1.024 entradas.
const LIMITE_USDZ_BYTES = LIMITE_GLB_BYTES;
const LIMITE_USDZ_ENTRADAS = 1024;

/** Mede o GLB publicado (e lê se veio do "Criar 3D com uma foto"), usando a validação Node do preparo. */
export async function validarUploadGlb(bytes: Uint8Array, medidasProduto: DimensoesFisicas) {
  const doc = await validarArquivo(bytes);
  const medidasArquivo = comOrigem(medirModelo(doc), doc);
  const { status } = conferirDimensoes(medidasArquivo, medidasProduto);
  return { medidasArquivo, validacaoEscala: status };
}

/** Verifica o diretório ZIP e aceita apenas entradas armazenadas sem compressão, como exige USDZ. */
export function validarUploadUsdz(bytes: Uint8Array) {
  if (bytes.length > LIMITE_USDZ_BYTES) throw new Error("USDZ excede 15 MB.");
  const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fim = bytes.length - 22;
  if (fim < 4 || dados.getUint32(0, true) !== 0x04034b50 || dados.getUint32(fim, true) !== 0x06054b50) {
    throw new Error("USDZ inválido. Esperado pacote ZIP com arquivos armazenados.");
  }
  const quantidade = dados.getUint16(fim + 10, true);
  if (quantidade > LIMITE_USDZ_ENTRADAS) throw new Error("USDZ excede 1.024 entradas.");
  const inicio = dados.getUint32(fim + 16, true);
  if (!quantidade || inicio + dados.getUint32(fim + 12, true) !== fim ||
      dados.getUint16(fim + 4, true) || dados.getUint16(fim + 6, true) ||
      dados.getUint16(fim + 8, true) !== quantidade || dados.getUint16(fim + 20, true)) {
    throw new Error("Diretório USDZ inválido.");
  }
  const nomes = new Set<string>();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const intervalos: [number, number][] = [];
  let cursor = inicio;
  let total = 0;
  for (let indice = 0; indice < quantidade; indice++) {
    if (cursor + 46 > fim || dados.getUint32(cursor, true) !== 0x02014b50) throw new Error("Entrada USDZ inválida.");
    const flags = dados.getUint16(cursor + 8, true);
    const tamanho = dados.getUint32(cursor + 24, true);
    const tamanhoNome = dados.getUint16(cursor + 28, true);
    const local = dados.getUint32(cursor + 42, true);
    const nomeInicio = cursor + 46;
    const proximo = nomeInicio + tamanhoNome + dados.getUint16(cursor + 30, true) + dados.getUint16(cursor + 32, true);
    if (proximo > fim || local + 30 > inicio || flags & ~0x800 || dados.getUint16(cursor + 10, true) ||
        tamanho !== dados.getUint32(cursor + 20, true) || dados.getUint16(cursor + 34, true) ||
        dados.getUint32(local, true) !== 0x04034b50 || dados.getUint16(local + 6, true) !== flags ||
        dados.getUint16(local + 8, true) || dados.getUint32(local + 18, true) !== tamanho ||
        dados.getUint32(local + 22, true) !== tamanho || dados.getUint16(local + 26, true) !== tamanhoNome) {
      throw new Error("Cabeçalho USDZ inválido ou arquivo compactado.");
    }
    total += tamanho;
    if (total > LIMITE_USDZ_BYTES) throw new Error("Conteúdo USDZ descompactado excede 15 MB.");
    const nome = decoder.decode(bytes.subarray(nomeInicio, nomeInicio + tamanhoNome));
    const nomeLocal = decoder.decode(bytes.subarray(local + 30, local + 30 + tamanhoNome));
    const dadosInicio = local + 30 + tamanhoNome + dados.getUint16(local + 28, true);
    const dadosFim = dadosInicio + tamanho;
    if (nome !== nomeLocal || nomes.has(nome) || /[\\:\x00-\x1f]/u.test(nome) ||
        nome.split("/").some((parte) => !parte || parte === "." || parte === "..") ||
        dadosFim > inicio || (dados.getUint32(cursor + 38, true) >>> 28) === 0xa) {
      throw new Error("Caminho ou conteúdo USDZ inválido.");
    }
    nomes.add(nome);
    intervalos.push([local, dadosFim]);
    cursor = proximo;
  }
  intervalos.sort(([a], [b]) => a - b);
  if (cursor !== fim || intervalos[0][0] !== 0 ||
      intervalos.some(([local], indice) => indice > 0 && local < intervalos[indice - 1][1])) {
    throw new Error("Conteúdo USDZ fora dos limites.");
  }
}
