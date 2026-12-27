import { beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("@vercel/blob/client", () => blob);

import type { EdicaoPainel } from "../models/painel";
import { enviarArquivosDaEdicao } from "./envio-direto";

const valor = {} as Extract<EdicaoPainel, { tipo: "produto" }>["valor"];

beforeEach(() => {
  blob.upload.mockReset().mockImplementation(async (pathname: string) => ({ pathname }));
});

describe("enviarArquivosDaEdicao", () => {
  it("sobe foto, GLB e USDZ para a pasta temporária e troca por referências", async () => {
    const foto = new File(["f"], "foto.jpg", { type: "image/jpeg" });
    const glb = new File([new Uint8Array(5 * 1024 * 1024)], "prato.glb");
    const usdz = new File(["u"], "prato.usdz");
    const pedido = await enviarArquivosDaEdicao("casa-a", {
      tipo: "produto", valor, foto, modelo: { presente: true, glb, usdz, arHabilitado: true },
    });
    if (pedido.tipo !== "produto") throw new Error("tipo");
    expect(pedido.foto).toEqual({ temporario: expect.stringMatching(/^temporarios\/casa-a\/[a-f0-9-]{36}\.jpg$/), nome: "foto.jpg", tipo: "image/jpeg" });
    expect(pedido.modelo).toMatchObject({ presente: true, arHabilitado: true, glb: { nome: "prato.glb" }, usdz: { nome: "prato.usdz" } });
    expect(blob.upload).toHaveBeenCalledWith(expect.stringMatching(/\.glb$/), glb, {
      access: "private", handleUploadUrl: "/api/uploads", clientPayload: JSON.stringify({ slug: "casa-a", bytes: 5 * 1024 * 1024 }),
      contentType: "model/gltf-binary", multipart: true,
    });
    expect(blob.upload).toHaveBeenCalledWith(expect.stringMatching(/\.usdz$/), usdz, expect.objectContaining({ multipart: false }));
  });

  it("logo da identidade e edições sem arquivo", async () => {
    const logo = new File(["l"], "logo.webp", { type: "image/webp" });
    const pedido = await enviarArquivosDaEdicao("casa-a", { tipo: "identidade", valor: {} as never, logo });
    expect(pedido).toMatchObject({ logo: { temporario: expect.stringMatching(/\.webp$/) } });
    expect(await enviarArquivosDaEdicao("casa-a", { tipo: "identidade", valor: {} as never })).toMatchObject({ logo: undefined });
    const categoria = { tipo: "categoria", nome: "Pratos" } as const;
    expect(await enviarArquivosDaEdicao("casa-a", categoria)).toBe(categoria);
    expect(await enviarArquivosDaEdicao("casa-a", { tipo: "produto", valor })).toMatchObject({ foto: undefined, modelo: undefined });
  });

  it("recusa formato desconhecido antes de enviar", async () => {
    await expect(enviarArquivosDaEdicao("casa-a", { tipo: "produto", valor, foto: new File(["g"], "a.gif", { type: "image/gif" }) }))
      .rejects.toThrow("Formato de arquivo não aceito.");
    expect(blob.upload).not.toHaveBeenCalled();
  });
});
