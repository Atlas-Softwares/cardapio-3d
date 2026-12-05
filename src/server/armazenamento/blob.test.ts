// @vitest-environment node
import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  class BlobNotFoundError extends Error {}
  return { BlobNotFoundError, put: vi.fn(), head: vi.fn() };
});
vi.mock("@vercel/blob", () => sdk);

import { criarArmazenamentoBlob } from "./blob";

const restaurante = "11111111-1111-4111-8111-111111111111";
const produto = "22222222-2222-4222-8222-222222222222";
const blob = criarArmazenamentoBlob("token-teste");

beforeEach(() => {
  sdk.put.mockReset().mockResolvedValue({});
  sdk.head.mockReset();
  vi.unstubAllGlobals();
});

describe("criarArmazenamentoBlob", () => {
  it("grava pelo hash do conteúdo, sem sufixo aleatório, com tipo e cache longo", async () => {
    const chave = await blob.salvar(restaurante, produto, "glb", new Uint8Array([1, 2, 3]));
    expect(chave).toMatch(new RegExp(`^${restaurante}/${produto}/[a-f0-9]{64}\\.glb$`));
    expect(sdk.put).toHaveBeenCalledWith(chave, expect.any(Buffer), expect.objectContaining({
      access: "public", token: "token-teste", addRandomSuffix: false, allowOverwrite: true,
      contentType: "model/gltf-binary", cacheControlMaxAge: 31_536_000,
    }));
    expect(blob.url(chave)).toBe(`/arquivos/${chave}`);
  });

  it("lê os bytes pelo endereço do provedor e trata ausência como ENOENT", async () => {
    const chave = `${restaurante}/${produto}/${"a".repeat(64)}.webp`;
    sdk.head.mockResolvedValueOnce({ url: "https://loja.public.blob.vercel-storage.com/x" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array([9, 8]))));
    expect(Array.from(await blob.ler(chave))).toEqual([9, 8]);
    sdk.head.mockRejectedValueOnce(new sdk.BlobNotFoundError());
    await expect(blob.ler(chave)).rejects.toMatchObject({ code: "ENOENT" });
    sdk.head.mockResolvedValueOnce({ url: "https://loja.public.blob.vercel-storage.com/x" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(blob.ler(chave)).rejects.toMatchObject({ code: "ENOENT" });
    sdk.head.mockResolvedValueOnce({ url: "https://loja.public.blob.vercel-storage.com/x" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    await expect(blob.ler(chave)).rejects.toThrow("Falha ao ler o arquivo (500).");
  });

  it("urlDireta devolve null para chave ausente e repassa outros erros", async () => {
    const chave = `${restaurante}/${produto}/${"b".repeat(64)}.usdz`;
    sdk.head.mockResolvedValueOnce({ url: "https://loja.public.blob.vercel-storage.com/y" });
    expect(await blob.urlDireta(chave)).toBe("https://loja.public.blob.vercel-storage.com/y");
    sdk.head.mockRejectedValueOnce(new sdk.BlobNotFoundError());
    expect(await blob.urlDireta(chave)).toBeNull();
    sdk.head.mockRejectedValueOnce(new Error("rede"));
    await expect(blob.urlDireta(chave)).rejects.toThrow("rede");
  });

  it("não aceita chaves fora do formato emitido", async () => {
    await expect(blob.urlDireta("../segredo.glb")).rejects.toThrow("Chave de arquivo inválida.");
    expect(() => blob.url("x/y.glb")).toThrow("Chave de arquivo inválida.");
    expect(sdk.head).not.toHaveBeenCalled();
  });
});
