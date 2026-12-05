// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const armazenamento = vi.hoisted(() => ({ ler: vi.fn(), url: vi.fn(), salvar: vi.fn(), urlDireta: vi.fn() }));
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

beforeEach(() => {
  vi.clearAllMocks();
  publicacao.arquivoPublicado.mockResolvedValue(null);
  publicacao.arquivoAdministrado.mockResolvedValue(null);
});

describe("GET /arquivos no Vercel Blob", () => {
  it("modelo publicado redireciona ao provedor com cache curto", async () => {
    publicacao.arquivoPublicado.mockResolvedValue({ extensao: "glb" });
    armazenamento.urlDireta.mockResolvedValue("https://loja.public.blob.vercel-storage.com/m.glb");
    const resposta = await pedir(`${chave}.glb`);
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get("location")).toBe("https://loja.public.blob.vercel-storage.com/m.glb");
    expect(resposta.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(armazenamento.ler).not.toHaveBeenCalled();
  });

  it("prévia do admin redireciona sem cache; sem permissão nem revela o endereço", async () => {
    publicacao.arquivoAdministrado.mockResolvedValueOnce({ extensao: "usdz" });
    armazenamento.urlDireta.mockResolvedValue("https://loja.public.blob.vercel-storage.com/m.usdz");
    expect((await pedir(`${chave}.usdz`)).headers.get("cache-control")).toBe("private, no-store");
    const negado = await pedir(`${chave}.usdz`);
    expect(negado.status).toBe(404);
    expect(armazenamento.urlDireta).toHaveBeenCalledTimes(1);
  });

  it("modelo sumido do provedor dá 404 e imagens continuam passando pela rota", async () => {
    publicacao.arquivoPublicado.mockResolvedValue({ extensao: "glb" });
    armazenamento.urlDireta.mockResolvedValue(null);
    expect((await pedir(`${chave}.glb`)).status).toBe(404);
    publicacao.arquivoPublicado.mockResolvedValue({ extensao: "webp" });
    armazenamento.ler.mockResolvedValue(new Uint8Array([1]));
    const imagem = await pedir(`${chave}.webp`);
    expect(imagem.status).toBe(200);
    expect(imagem.headers.get("content-type")).toBe("image/webp");
    armazenamento.ler.mockRejectedValue(Object.assign(new Error("x"), { code: "ENOENT" }));
    expect((await pedir(`${chave}.webp`)).status).toBe(404);
  });
});
