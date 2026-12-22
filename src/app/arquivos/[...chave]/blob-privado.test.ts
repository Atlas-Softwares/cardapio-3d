// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const armazenamento = vi.hoisted(() => ({ ler: vi.fn(), url: vi.fn(), salvar: vi.fn(), entregar: vi.fn() }));
vi.mock("../../../server/armazenamento/local", () => ({
  armazenamento,
  tiposArquivo: { glb: "model/gltf-binary", usdz: "model/vnd.usdz+zip", webp: "image/webp" },
}));
const publicacao = vi.hoisted(() => ({ arquivoPublicado: vi.fn(), arquivoAdministrado: vi.fn() }));
vi.mock("../../../server/armazenamento/publicacao", () => publicacao);

import { GET } from "./route";

const chave = `11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/${"c".repeat(64)}`;
/** Chama a rota como o Next chama. */
const pedir = (arquivo: string) => GET(new Request(`http://localhost/arquivos/${arquivo}`), { params: Promise.resolve({ chave: arquivo.split("/") }) });
/** Arquivo aberto em fluxo. */
const aberto = (bytes: number[]) => ({ fluxo: new Response(new Uint8Array(bytes)).body, tamanho: bytes.length });

beforeEach(() => {
  vi.clearAllMocks();
  publicacao.arquivoPublicado.mockResolvedValue(null);
  publicacao.arquivoAdministrado.mockResolvedValue(null);
});

describe("GET /arquivos no Vercel Blob privado", () => {
  it("publicado: entrega em fluxo com tamanho, tipo e cache longo", async () => {
    publicacao.arquivoPublicado.mockResolvedValue({ extensao: "glb" });
    armazenamento.entregar.mockResolvedValue(aberto([1, 2, 3]));
    const resposta = await pedir(`${chave}.glb`);
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("content-type")).toBe("model/gltf-binary");
    expect(resposta.headers.get("content-length")).toBe("3");
    expect(resposta.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(armazenamento.ler).not.toHaveBeenCalled();
  });

  it("prévia do admin sai sem cache; sem permissão nem abre o arquivo", async () => {
    publicacao.arquivoAdministrado.mockResolvedValueOnce({ extensao: "webp" });
    armazenamento.entregar.mockResolvedValue(aberto([7]));
    expect((await pedir(`${chave}.webp`)).headers.get("cache-control")).toBe("private, no-store");
    expect((await pedir(`${chave}.webp`)).status).toBe(404);
    expect(armazenamento.entregar).toHaveBeenCalledTimes(1);
  });

  it("arquivo sumido do provedor dá 404", async () => {
    publicacao.arquivoPublicado.mockResolvedValue({ extensao: "usdz" });
    armazenamento.entregar.mockResolvedValue(null);
    const resposta = await pedir(`${chave}.usdz`);
    expect(resposta.status).toBe(404);
    expect(resposta.headers.get("cache-control")).toBe("no-store");
  });

  it("acima do limite: 307 para a URL assinada, com cache curto e sem referenciador", async () => {
    const url = `https://loja123.private.blob.vercel-storage.com/${chave}.glb?vercel-blob-signature=x`;
    publicacao.arquivoPublicado.mockResolvedValueOnce({ extensao: "glb" });
    armazenamento.entregar.mockResolvedValue({ urlAssinada: url, tamanho: 9_000_000 });
    const publicado = await pedir(`${chave}.glb`);
    expect(publicado.status).toBe(307);
    expect(publicado.headers.get("location")).toBe(url);
    expect(publicado.headers.get("cache-control")).toBe("public, max-age=60");
    expect(publicado.headers.get("referrer-policy")).toBe("no-referrer");
    expect(armazenamento.entregar).toHaveBeenCalledWith(`${chave}.glb`);
    publicacao.arquivoAdministrado.mockResolvedValueOnce({ extensao: "glb" });
    const previa = await pedir(`${chave}.glb`);
    expect(previa.status).toBe(307);
    expect(previa.headers.get("cache-control")).toBe("private, max-age=60");
  });
});
