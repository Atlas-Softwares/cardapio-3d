// @vitest-environment node
import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  class BlobNotFoundError extends Error {}
  return { BlobNotFoundError, get: vi.fn(), del: vi.fn() };
});
vi.mock("@vercel/blob", () => sdk);

import type { EdicaoPainel } from "../../features/admin/models/painel";
import { apagarTemporarios, receberArquivos } from "./temporarios";

const id = "11111111-1111-4111-8111-111111111111";
const glb = { temporario: `temporarios/casa-a/${id}.glb`, nome: "prato.glb", tipo: "model/gltf-binary" };
const foto = { temporario: `temporarios/casa-a/${id}.webp`, nome: "foto.webp", tipo: "image/webp" };
/** Resultado de get() com um conteúdo do tamanho informado. */
const encontrado = (tamanho: number, declarado = tamanho) =>
  ({ statusCode: 200, stream: new Response(new Uint8Array(tamanho).fill(1)).body, blob: { size: declarado } });
const valor = {} as Extract<EdicaoPainel, { tipo: "produto" }>["valor"];

beforeEach(() => {
  sdk.get.mockReset().mockImplementation(async () => encontrado(3));
  sdk.del.mockReset().mockResolvedValue(undefined);
});

describe("receberArquivos", () => {
  it("troca as referências do restaurante por arquivos e lista o que apagar", async () => {
    const { edicao, caminhos } = await receberArquivos("casa-a", {
      tipo: "produto", valor, foto, modelo: { presente: true, glb, manterUsdz: true },
    }, "token");
    if (edicao.tipo !== "produto") throw new Error("tipo");
    expect(edicao.foto).toBeInstanceOf(File);
    expect(edicao.foto?.type).toBe("image/webp");
    expect(new Uint8Array(await edicao.modelo!.glb!.arrayBuffer())).toEqual(new Uint8Array([1, 1, 1]));
    expect(edicao.modelo).toMatchObject({ presente: true, manterUsdz: true, usdz: undefined });
    expect(caminhos).toEqual([foto.temporario, glb.temporario]);
    expect(sdk.get).toHaveBeenCalledWith(glb.temporario, { access: "private", token: "token", useCache: false });
  });

  it("deixa File comum e edições sem arquivo passarem iguais (disco local)", async () => {
    const logo = new File(["x"], "logo.png", { type: "image/png" });
    const identidade = { tipo: "identidade", valor: {} as never, logo } as const;
    expect((await receberArquivos("casa-a", identidade, undefined)).edicao).toEqual(identidade);
    const categoria = { tipo: "categoria", nome: "Pratos" } as const;
    expect(await receberArquivos("casa-a", categoria, undefined)).toEqual({ edicao: categoria, caminhos: [] });
    expect(sdk.get).not.toHaveBeenCalled();
  });

  it("recusa referência de outro restaurante, fora do formato ou com URL", async () => {
    for (const logo of [
      { ...foto, temporario: `temporarios/casa-b/${id}.webp` },
      { ...foto, temporario: "https://evil.example/x.webp" },
      { temporario: foto.temporario },
      "temporarios/casa-a/x.webp",
    ]) {
      await expect(receberArquivos("casa-a", { tipo: "identidade", valor: {} as never, logo: logo as never }, "token"))
        .rejects.toThrow("Envie o arquivo de novo");
    }
    expect(sdk.get).not.toHaveBeenCalled();
  });

  it("recusa ausente ou grande demais e apaga o que já tinha sido lido", async () => {
    sdk.get.mockImplementationOnce(async () => encontrado(3)).mockImplementationOnce(async () => encontrado(1, 16 * 1024 * 1024));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto, modelo: { presente: true, glb } }, "token"))
      .rejects.toThrow("Envie o arquivo de novo");
    expect(sdk.del).toHaveBeenCalledWith([foto.temporario, glb.temporario], { token: "token" });

    for (const resposta of [
      () => Promise.reject(new sdk.BlobNotFoundError()),
      async () => null,
      async () => ({ statusCode: 304, stream: null, blob: {} }),
      // O tamanho declarado mente: o limite vale também durante a leitura.
      async () => encontrado(6 * 1024 * 1024, 10),
    ]) {
      sdk.get.mockImplementationOnce(resposta);
      await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("Envie o arquivo de novo");
    }
    sdk.get.mockRejectedValueOnce(new Error("rede"));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("rede");
  });

  it("sem token configurado, recusa a referência", async () => {
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, undefined))
      .rejects.toThrow("O envio direto de arquivos não está configurado.");
  });
});

describe("apagarTemporarios", () => {
  it("apaga em lote, ignora falhas e não chama nada sem caminhos ou token", async () => {
    sdk.del.mockRejectedValueOnce(new Error("rede"));
    await expect(apagarTemporarios([foto.temporario], "token")).resolves.toBeUndefined();
    await apagarTemporarios([], "token");
    await apagarTemporarios([foto.temporario], undefined);
    expect(sdk.del).toHaveBeenCalledTimes(1);
  });
});
