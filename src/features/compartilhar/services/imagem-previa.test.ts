// @vitest-environment node
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Chave no formato do armazenamento (restaurante/produto/hash.ext). */
const CHAVE = "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/" + "a".repeat(64) + ".webp";

const mocks = vi.hoisted(() => ({ ler: vi.fn(), publicado: vi.fn() }));
vi.mock("@/server/armazenamento/local", () => ({ armazenamento: { ler: mocks.ler } }));
vi.mock("@/server/armazenamento/publicacao", () => ({ arquivoPublicado: mocks.publicado }));

const { imagemParaPrevia } = await import("./imagem-previa");

/** Lê de volta o JPEG de uma `data:` URL. */
function decodificar(dataUrl: string) {
  expect(dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
  return sharp(Buffer.from(dataUrl.split(",")[1], "base64")).metadata();
}

beforeEach(() => {
  mocks.ler.mockReset();
  mocks.publicado.mockReset();
});

describe("imagemParaPrevia", () => {
  it("foto enviada e publicada: lê pelo armazenamento (nunca pela URL do provedor) e converte WebP em JPEG", async () => {
    const webp = await sharp({ create: { width: 800, height: 600, channels: 4, background: "#80402080" } }).webp().toBuffer();
    mocks.publicado.mockResolvedValue({});
    mocks.ler.mockResolvedValue(new Uint8Array(webp));
    const dataUrl = await imagemParaPrevia(`/arquivos/${CHAVE}`, { largura: 520, altura: 630 });
    expect(mocks.publicado).toHaveBeenCalledWith(CHAVE);
    expect(mocks.ler).toHaveBeenCalledWith(CHAVE);
    expect(await decodificar(dataUrl!)).toMatchObject({ format: "jpeg", width: 520, height: 630 });
  });

  it("foto de rascunho ou de restaurante não publicado não entra", async () => {
    mocks.publicado.mockResolvedValue(null);
    expect(await imagemParaPrevia(`/arquivos/${CHAVE}`, { largura: 10, altura: 10 })).toBeNull();
    expect(mocks.ler).not.toHaveBeenCalled();
  });

  it("SVG da pasta public vira bitmap; \"contain\" mantém a imagem inteira no tamanho pedido", async () => {
    const dataUrl = await imagemParaPrevia("/marca-restaurante-padrao.svg", { largura: 220, altura: 220, ajuste: "contain", fundo: "#123456" });
    expect(await decodificar(dataUrl!)).toMatchObject({ width: 220, height: 220 });
  });

  it.each([
    ["sem endereço", undefined],
    ["endereço externo", "https://exemplo.com/foto.png"],
    ["protocolo relativo", "//exemplo.com/foto.png"],
    ["fora da pasta public", "/../package.json"],
    ["subida de pasta disfarçada", "/modelos/../../.env.png"],
    ["extensão que não é imagem", "/modelos/demo/abacate.glb"],
  ])("%s → null", async (_caso, url) => {
    expect(await imagemParaPrevia(url, { largura: 10, altura: 10 })).toBeNull();
  });

  it("arquivo que falta ou bytes que não são imagem → null (a prévia sai sem foto)", async () => {
    expect(await imagemParaPrevia("/nao-existe.png", { largura: 10, altura: 10 })).toBeNull();
    mocks.publicado.mockResolvedValue({});
    mocks.ler.mockResolvedValue(new TextEncoder().encode("não é imagem"));
    expect(await imagemParaPrevia(`/arquivos/${CHAVE}`, { largura: 10, altura: 10 })).toBeNull();
  });
});
