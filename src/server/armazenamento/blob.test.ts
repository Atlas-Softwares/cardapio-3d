// @vitest-environment node
import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  class BlobNotFoundError extends Error {}
  return { BlobNotFoundError, put: vi.fn(), get: vi.fn(), del: vi.fn() };
});
vi.mock("@vercel/blob", () => sdk);

import { criarArmazenamentoBlob } from "./blob";
import { lerFluxo } from "./fluxo";

const restaurante = "11111111-1111-4111-8111-111111111111";
const produto = "22222222-2222-4222-8222-222222222222";
const blob = criarArmazenamentoBlob("token-teste");
const chave = `${restaurante}/${produto}/${"a".repeat(64)}.glb`;

/** Resultado de get() com o conteúdo informado. */
const encontrado = (bytes: number[]) => ({ statusCode: 200, stream: new Response(new Uint8Array(bytes)).body, blob: { size: bytes.length } });

beforeEach(() => {
  sdk.put.mockReset().mockResolvedValue({});
  sdk.get.mockReset();
  sdk.del.mockReset().mockResolvedValue(undefined);
});

describe("criarArmazenamentoBlob (store privado)", () => {
  it("grava privado pelo hash do conteúdo, sem sufixo aleatório e com o tipo certo", async () => {
    const salva = await blob.salvar(restaurante, produto, "glb", new Uint8Array([1, 2, 3]));
    expect(salva).toMatch(new RegExp(`^${restaurante}/${produto}/[a-f0-9]{64}\\.glb$`));
    expect(sdk.put).toHaveBeenCalledWith(salva, expect.any(Buffer), {
      access: "private", token: "token-teste", addRandomSuffix: false, allowOverwrite: true, contentType: "model/gltf-binary",
    });
    expect(blob.url(salva)).toBe(`/arquivos/${salva}`);
  });

  it("lê com o token e trata ausência como ENOENT", async () => {
    sdk.get.mockResolvedValueOnce(encontrado([9, 8]));
    expect(Array.from(await blob.ler(chave))).toEqual([9, 8]);
    expect(sdk.get).toHaveBeenCalledWith(chave, { access: "private", token: "token-teste" });
    sdk.get.mockResolvedValueOnce(null);
    await expect(blob.ler(chave)).rejects.toMatchObject({ code: "ENOENT" });
    sdk.get.mockRejectedValueOnce(new sdk.BlobNotFoundError());
    await expect(blob.ler(chave)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("abre em fluxo com o tamanho e repassa erros que não são ausência", async () => {
    sdk.get.mockResolvedValueOnce(encontrado([1, 2, 3, 4]));
    const aberto = await blob.abrir(chave);
    expect(aberto?.tamanho).toBe(4);
    expect(Array.from(await lerFluxo(aberto!.fluxo))).toEqual([1, 2, 3, 4]);
    sdk.get.mockResolvedValueOnce({ statusCode: 304, stream: null, blob: {} });
    expect(await blob.abrir(chave)).toBeNull();
    sdk.get.mockRejectedValueOnce(new Error("rede"));
    await expect(blob.abrir(chave)).rejects.toThrow("rede");
  });

  it("remove o lote numa chamada só, com o token, e trata ausência como sucesso", async () => {
    const outra = chave.replace("a".repeat(64), "b".repeat(64)).replace(".glb", ".usdz");
    await blob.remover([chave, outra]);
    expect(sdk.del).toHaveBeenCalledTimes(1);
    expect(sdk.del).toHaveBeenCalledWith([chave, outra], { token: "token-teste" });
    await blob.remover([]);
    expect(sdk.del).toHaveBeenCalledTimes(1);
    sdk.del.mockRejectedValueOnce(new sdk.BlobNotFoundError());
    await expect(blob.remover([chave])).resolves.toBeUndefined();
    sdk.del.mockRejectedValueOnce(new Error("rede"));
    await expect(blob.remover([chave])).rejects.toThrow("rede");
  });

  it("recusa o lote inteiro se alguma chave estiver fora do formato", async () => {
    await expect(blob.remover([chave, "temporarios/casa-a/x.glb"])).rejects.toThrow("Chave de arquivo inválida.");
    expect(sdk.del).not.toHaveBeenCalled();
  });

  it("não aceita chaves fora do formato emitido", async () => {
    await expect(blob.abrir("../segredo.glb")).rejects.toThrow("Chave de arquivo inválida.");
    expect(() => blob.url("x/y.glb")).toThrow("Chave de arquivo inválida.");
    expect(sdk.get).not.toHaveBeenCalled();
  });
});

describe("lerFluxo", () => {
  it("junta as partes e para no limite", async () => {
    const fluxo = () => new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array([1, 2])); c.enqueue(new Uint8Array([3])); c.close(); } });
    expect(Array.from(await lerFluxo(fluxo()))).toEqual([1, 2, 3]);
    await expect(lerFluxo(fluxo(), 2)).rejects.toThrow("Arquivo maior que o limite.");
  });
});
