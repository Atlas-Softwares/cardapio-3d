// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ handleUpload: vi.fn() }));
vi.mock("@vercel/blob/client", () => blob);
const sessao = vi.hoisted(() => ({ exigirAdminDe: vi.fn() }));
vi.mock("@/server/auth/sessao", () => sessao);
const limite = vi.hoisted(() => {
  class LimiteEnvioError extends Error {}
  return { LimiteEnvioError, reservarEnvio: vi.fn() };
});
vi.mock("@/server/auth/limite-envios", () => limite);

import { POST } from "./route";

const caminho = "temporarios/casa-a/11111111-1111-4111-8111-111111111111.glb";

/** Pedido de token como o SDK do navegador envia. */
function pedido(corpo: unknown, cabecalhos: Record<string, string> = { "sec-fetch-site": "same-origin" }) {
  return new Request("http://localhost/api/uploads", { method: "POST", headers: cabecalhos, body: JSON.stringify(corpo) });
}
const declarado = (slug = "casa-a", bytes = 5_000_000) => JSON.stringify({ slug, bytes });
const gerar = (pathname = caminho, clientPayload: string | null = declarado()) =>
  ({ type: "blob.generate-client-token", payload: { pathname, clientPayload, multipart: true } });

beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token");
  sessao.exigirAdminDe.mockReset().mockResolvedValue({ restauranteId: "r", usuarioId: "admin-1" });
  limite.reservarEnvio.mockReset().mockResolvedValue(undefined);
  // Simula o SDK chamando a conferência com o caminho e o payload do cliente.
  blob.handleUpload.mockReset().mockImplementation(async ({ body, onBeforeGenerateToken }) => ({
    type: "blob.generate-client-token",
    restricoes: await onBeforeGenerateToken(body.payload.pathname, body.payload.clientPayload, true),
  }));
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/uploads", () => {
  it("emite token só para a pasta temporária do restaurante administrado, com o tipo fixo e o tamanho declarado", async () => {
    const resposta = await POST(pedido(gerar()));
    expect(resposta.status).toBe(200);
    const { restricoes } = await resposta.json();
    expect(sessao.exigirAdminDe).toHaveBeenCalledWith("casa-a");
    expect(limite.reservarEnvio).toHaveBeenCalledWith("admin-1", 5_000_000);
    expect(restricoes).toMatchObject({
      allowedContentTypes: ["model/gltf-binary"], maximumSizeInBytes: 5_000_000,
      addRandomSuffix: false, allowOverwrite: false, ttlDays: 1,
    });
    expect(restricoes.validUntil).toBeGreaterThan(Date.now());
  });

  it("acima do limite de envios do admin, responde 429 com a mensagem do limite", async () => {
    limite.reservarEnvio.mockRejectedValueOnce(new limite.LimiteEnvioError("Limite de envios: 120 arquivos por hora. Tente de novo em 5 minutos."));
    const resposta = await POST(pedido(gerar()));
    expect(resposta.status).toBe(429);
    expect(await resposta.json()).toEqual({ error: "Limite de envios: 120 arquivos por hora. Tente de novo em 5 minutos." });
  });

  it("recusa tamanho ausente, inválido ou acima do limite do tipo, sem contar o envio", async () => {
    for (const payload of ["casa-a", declarado("casa-a", 0), declarado("casa-a", 1.5), declarado("casa-a", 15 * 1024 * 1024 + 1), null, "{"]) {
      expect((await POST(pedido(gerar(caminho, payload)))).status).toBe(400);
    }
    expect(limite.reservarEnvio).not.toHaveBeenCalled();
    expect(sessao.exigirAdminDe).not.toHaveBeenCalled();
  });

  it("recusa caminho de outro restaurante, fora do formato ou sessão sem acesso", async () => {
    expect((await POST(pedido(gerar(caminho, declarado("casa-b"))))).status).toBe(400);
    expect((await POST(pedido(gerar("casa-a/22222222-2222-4222-8222-222222222222.glb")))).status).toBe(400);
    sessao.exigirAdminDe.mockRejectedValueOnce(new Error("Acesso administrativo negado."));
    expect((await POST(pedido(gerar()))).status).toBe(400);
  });

  it("recusa outra origem, aviso de conclusão, JSON inválido e falta de configuração", async () => {
    expect((await POST(pedido(gerar(), { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await POST(pedido({ type: "blob.upload-completed", payload: {} }))).status).toBe(400);
    expect((await POST(new Request("http://localhost/api/uploads", { method: "POST", body: "{" }))).status).toBe(400);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect((await POST(pedido(gerar()))).status).toBe(404);
    expect(blob.handleUpload).not.toHaveBeenCalled();
  });
});
