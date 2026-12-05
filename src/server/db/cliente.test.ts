// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fecharBanco, obterBanco } from "./cliente";

const drivers = vi.hoisted(() => {
  const cliente = { query: vi.fn(), release: vi.fn() };
  const pool = { connect: vi.fn(async () => cliente), end: vi.fn() };
  const lite = { close: vi.fn() };
  return { cliente, pool, lite, migrarPg: vi.fn(), migrarLite: vi.fn(), construirLite: vi.fn(), mkdir: vi.fn() };
});

vi.mock("node:fs/promises", async (original) => ({
  ...await original<typeof import("node:fs/promises")>(), mkdir: drivers.mkdir,
}));
vi.mock("pg", () => ({
  Pool: class { connect = drivers.pool.connect; end = drivers.pool.end; },
}));
vi.mock("@electric-sql/pglite", () => ({
  PGlite: class {
    close = drivers.lite.close;
    constructor(caminho?: string) { drivers.construirLite(caminho); }
  },
}));
vi.mock("drizzle-orm/pglite", () => ({ drizzle: vi.fn(() => ({ modo: "lite" })) }));
vi.mock("drizzle-orm/pglite/migrator", () => ({ migrate: drivers.migrarLite }));
vi.mock("drizzle-orm/node-postgres", () => ({ drizzle: vi.fn(() => ({ modo: "pg" })) }));
vi.mock("drizzle-orm/node-postgres/migrator", () => ({ migrate: drivers.migrarPg }));

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", undefined);
  vi.stubEnv("CARDAPIO_BANCO_LOCAL", undefined);
});

afterEach(async () => {
  await fecharBanco();
  vi.unstubAllEnvs();
});

describe("conexão do banco", () => {
  it("aplica a migração Postgres sob lock e compartilha a conexão", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    const [primeiro, segundo] = await Promise.all([obterBanco(), obterBanco()]);
    expect(primeiro).toBe(segundo);
    expect(drivers.migrarPg).toHaveBeenCalledTimes(1);
    expect(drivers.cliente.query.mock.calls).toEqual([
      ["select pg_advisory_lock(4203956)"], ["select pg_advisory_unlock(4203956)"],
    ]);
    expect(drivers.cliente.release).toHaveBeenCalledOnce();
    await fecharBanco();
    expect(drivers.pool.end).toHaveBeenCalledOnce();
  });

  it("libera cliente e pool quando a migração Postgres falha", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    drivers.migrarPg.mockRejectedValueOnce(new Error("migration falhou"));
    await expect(obterBanco()).rejects.toThrow("migration falhou");
    expect(drivers.cliente.query).toHaveBeenLastCalledWith("select pg_advisory_unlock(4203956)");
    expect(drivers.cliente.release).toHaveBeenCalledOnce();
    expect(drivers.pool.end).toHaveBeenCalledOnce();
  });

  it("exige opção explícita para usar disco em produção sem Postgres", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(obterBanco()).rejects.toThrow("DATABASE_URL");
    vi.stubEnv("CARDAPIO_BANCO_LOCAL", "1");
    await obterBanco();
    expect(drivers.mkdir).toHaveBeenCalledWith(expect.stringMatching(/\.dados$/), { recursive: true });
    expect(drivers.construirLite).toHaveBeenCalledWith(expect.stringMatching(/pglite$/));
  });

  it("usa memória nos testes e reabre após falha de migração", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    drivers.migrarLite.mockRejectedValueOnce(new Error("migration falhou"));
    await expect(obterBanco()).rejects.toThrow("migration falhou");
    expect(drivers.lite.close).toHaveBeenCalledOnce();
    await obterBanco();
    expect(drivers.construirLite.mock.calls).toEqual([[undefined], [undefined]]);
    expect(drivers.pool.connect).not.toHaveBeenCalled();
  });
});
