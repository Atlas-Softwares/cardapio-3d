// @vitest-environment node
// GET /api/saude com o banco real de teste (PGlite em memória, com as migrations) e o Blob simulado.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  class BlobNotFoundError extends Error {}
  return { BlobNotFoundError, head: vi.fn() };
});
vi.mock("@vercel/blob", () => sdk);
// Fora de um pedido real o Next não tem contexto para connection(); aqui ela só é registrada.
const servidor = vi.hoisted(() => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/server", async (original) => ({ ...await original<typeof import("next/server")>(), ...servidor }));
const cliente = vi.hoisted(() => ({ falhar: null as null | "erro" | "travar" }));
vi.mock("@/server/db/cliente", async (original) => {
  const real = await original<typeof import("@/server/db/cliente")>();
  return {
    ...real,
    // Por padrão usa o banco de teste; os testes de falha trocam por erro ou espera sem fim.
    obterBanco: () => cliente.falhar === "erro"
      ? Promise.reject(new Error("connect ECONNREFUSED postgresql://usuario:senha@neon.example/banco"))
      : cliente.falhar === "travar" ? new Promise(() => {}) : real.obterBanco(),
  };
});

import diario from "../../../../drizzle/meta/_journal.json";
import { fecharBanco } from "@/server/db/cliente";
import type { RelatorioSaude } from "@/features/saude/models/saude";
import { PRAZO_VERIFICACAO_MS } from "@/features/saude/services/verificacoes";
import { GET } from "./route";

/** Última migration do diário (o PGlite de teste aplica todas). */
const ultimaTag = [...diario.entries].sort((a, b) => b.when - a.when)[0].tag;

/** Chama a rota e devolve status, cabeçalhos e corpo. */
async function pedir() {
  const resposta = await GET();
  const texto = await resposta.text();
  return { status: resposta.status, cabecalhos: resposta.headers, texto, corpo: JSON.parse(texto) as RelatorioSaude };
}

let logs: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  cliente.falhar = null;
  sdk.head.mockReset().mockRejectedValue(new sdk.BlobNotFoundError("não existe"));
  logs = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
  vi.stubEnv("CARDAPIO_SEGREDO_QR", "");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  logs.mockRestore();
});
afterAll(fecharBanco);

describe("GET /api/saude", () => {
  it("tudo local: 200, sem cache, dinâmica e com a última migration aplicada", async () => {
    const { status, cabecalhos, corpo } = await pedir();
    expect(status).toBe(200);
    expect(cabecalhos.get("cache-control")).toBe("no-store");
    expect(servidor.connection).toHaveBeenCalled();
    expect(corpo).toEqual({
      ok: true,
      versao: "local",
      banco: { situacao: "ok", ultimaMigration: ultimaTag, migrationDoCodigo: ultimaTag },
      armazenamento: { tipo: "local", situacao: "ok" },
      segredoQrConfigurado: false,
      siteUrlConfigurada: false,
    });
    expect(sdk.head).not.toHaveBeenCalled();
  });

  it("na Vercel: commit curto, Blob respondendo e variáveis marcadas sem expor valores", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_segredo-do-token");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "fc4ce56a1b2c3d4e5f60718293a4b5c6d7e8f901");
    vi.stubEnv("CARDAPIO_SEGREDO_QR", "segredo-muito-secreto");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://cardapio.example");
    const { status, texto, corpo } = await pedir();
    expect(status).toBe(200);
    expect(corpo).toMatchObject({
      ok: true, versao: "fc4ce56", armazenamento: { tipo: "blob", situacao: "ok" },
      segredoQrConfigurado: true, siteUrlConfigurada: true,
    });
    // Head de uma chave inexistente, com o token e prazo; nada é gravado.
    expect(sdk.head).toHaveBeenCalledWith(expect.stringMatching(/^saude\/[0-9a-f-]{36}\.txt$/), {
      token: "vercel_blob_rw_segredo-do-token", abortSignal: expect.any(AbortSignal),
    });
    for (const segredo of ["segredo-do-token", "segredo-muito-secreto", "cardapio.example"]) expect(texto).not.toContain(segredo);
  });

  it("Blob que responde com o arquivo também conta como ok", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token");
    sdk.head.mockResolvedValueOnce({ pathname: "saude/x.txt" });
    expect((await pedir()).corpo.armazenamento).toEqual({ tipo: "blob", situacao: "ok" });
  });

  it("Blob com erro (token inválido, store fora): 200 com ok false, e o motivo só no log", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token");
    sdk.head.mockRejectedValueOnce(new Error("Vercel Blob: Access denied"));
    const { status, corpo } = await pedir();
    expect(status).toBe(200);
    expect(corpo.ok).toBe(false);
    expect(corpo.armazenamento).toEqual({ tipo: "blob", situacao: "erro" });
    expect(logs).toHaveBeenCalledWith("[saude] armazenamento: Vercel Blob: Access denied");
  });

  it("banco fora: 503, sem migration, e a URL do banco não aparece nem no log", async () => {
    cliente.falhar = "erro";
    const { status, texto, corpo } = await pedir();
    expect(status).toBe(503);
    expect(corpo.ok).toBe(false);
    expect(corpo.banco).toEqual({ situacao: "erro", ultimaMigration: null, migrationDoCodigo: ultimaTag });
    expect(texto).not.toContain("senha");
    expect(logs).toHaveBeenCalledWith("[saude] banco: connect ECONNREFUSED postgres://***");
  });

  it("banco que não responde no prazo também dá 503", async () => {
    cliente.falhar = "travar";
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const resposta = pedir();
    await vi.advanceTimersByTimeAsync(PRAZO_VERIFICACAO_MS);
    const { status, corpo } = await resposta;
    expect(status).toBe(503);
    expect(corpo.banco.situacao).toBe("erro");
    expect(logs).toHaveBeenCalledWith(`[saude] banco: Sem resposta em ${PRAZO_VERIFICACAO_MS} ms.`);
  });
});
