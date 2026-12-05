// @vitest-environment node
import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  class BlobNotFoundError extends Error {}
  return { BlobNotFoundError, head: vi.fn(), del: vi.fn() };
});
vi.mock("@vercel/blob", () => sdk);

import type { EdicaoPainel } from "../../features/admin/models/painel";
import { apagarTemporarios, receberArquivos } from "./temporarios";

const id = "11111111-1111-4111-8111-111111111111";
const glb = { temporario: `temporarios/casa-a/${id}.glb`, nome: "prato.glb", tipo: "model/gltf-binary" };
const foto = { temporario: `temporarios/casa-a/${id}.webp`, nome: "foto.webp", tipo: "image/webp" };
const valor = {} as Extract<EdicaoPainel, { tipo: "produto" }>["valor"];

beforeEach(() => {
  sdk.head.mockReset().mockImplementation(async (caminho: string) => ({ url: `https://loja.public.blob.vercel-storage.com/${caminho}`, size: 3 }));
  sdk.del.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))));
});

describe("receberArquivos", () => {
  it("troca as referências do restaurante por arquivos e lista o que apagar", async () => {
    const { edicao, caminhos } = await receberArquivos("casa-a", {
      tipo: "produto", valor, foto, modelo: { presente: true, glb, manterUsdz: true },
    }, "token");
    if (edicao.tipo !== "produto") throw new Error("tipo");
    expect(edicao.foto).toBeInstanceOf(File);
    expect(edicao.foto?.type).toBe("image/webp");
    expect(new Uint8Array(await edicao.modelo!.glb!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(edicao.modelo).toMatchObject({ presente: true, manterUsdz: true, usdz: undefined });
    expect(caminhos).toEqual([foto.temporario, glb.temporario]);
    expect(sdk.head).toHaveBeenCalledWith(glb.temporario, { token: "token" });
  });

  it("deixa File comum e edições sem arquivo passarem iguais (disco local)", async () => {
    const logo = new File(["x"], "logo.png", { type: "image/png" });
    const identidade = { tipo: "identidade", valor: {} as never, logo } as const;
    expect((await receberArquivos("casa-a", identidade, undefined)).edicao).toEqual(identidade);
    const categoria = { tipo: "categoria", nome: "Pratos" } as const;
    expect(await receberArquivos("casa-a", categoria, undefined)).toEqual({ edicao: categoria, caminhos: [] });
    expect(sdk.head).not.toHaveBeenCalled();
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
    expect(sdk.head).not.toHaveBeenCalled();
  });

  it("recusa ausente ou grande demais e apaga o que já tinha sido lido", async () => {
    sdk.head.mockImplementationOnce(async () => ({ url: "https://loja.public.blob.vercel-storage.com/f", size: 3 }))
      .mockImplementationOnce(async () => ({ url: "https://loja.public.blob.vercel-storage.com/g", size: 16 * 1024 * 1024 }));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto, modelo: { presente: true, glb } }, "token"))
      .rejects.toThrow("Envie o arquivo de novo");
    expect(sdk.del).toHaveBeenCalledWith([foto.temporario, glb.temporario], { token: "token" });

    sdk.head.mockRejectedValueOnce(new sdk.BlobNotFoundError());
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("Envie o arquivo de novo");
    sdk.head.mockRejectedValueOnce(new Error("rede"));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("rede");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 403 })));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("Envie o arquivo de novo");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(6 * 1024 * 1024))));
    await expect(receberArquivos("casa-a", { tipo: "produto", valor, foto }, "token")).rejects.toThrow("Envie o arquivo de novo");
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
