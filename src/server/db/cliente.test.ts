// @vitest-environment node
import { dirname, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fecharBanco, obterBanco } from "./cliente";

const drivers = vi.hoisted(() => {
  const migrador = { connect: vi.fn(), end: vi.fn(async () => {}), query: vi.fn() };
  const pool = { end: vi.fn() };
  const lite = { close: vi.fn() };
  return {
    migrador, pool, lite, construirMigrador: vi.fn(), construirPool: vi.fn(), aplicar: vi.fn(),
    migrarLite: vi.fn(), construirLite: vi.fn(), mkdir: vi.fn(), readFile: vi.fn(),
  };
});

vi.mock("node:fs/promises", async (original) => ({
  ...await original<typeof import("node:fs/promises")>(), mkdir: drivers.mkdir, readFile: drivers.readFile,
}));
vi.mock("pg", () => ({
  Client: class {
    connect = drivers.migrador.connect; end = drivers.migrador.end; query = drivers.migrador.query;
    constructor(opcoes: unknown) { drivers.construirMigrador(opcoes); }
  },
  Pool: class {
    end = drivers.pool.end;
    constructor(opcoes: unknown) { drivers.construirPool(opcoes); }
  },
}));
vi.mock("./migracoes", async (original) => ({
  ...await original<typeof import("./migracoes")>(),
  aplicarMigrations: drivers.aplicar,
  lerMigrations: vi.fn(() => []),
}));
vi.mock("@electric-sql/pglite", () => ({
  PGlite: class {
    close = drivers.lite.close;
    constructor(caminho?: unknown) { drivers.construirLite(caminho); }
  },
}));
vi.mock("drizzle-orm/pglite", () => ({ drizzle: vi.fn(() => ({ modo: "lite" })) }));
vi.mock("drizzle-orm/pglite/migrator", () => ({ migrate: drivers.migrarLite }));
vi.mock("drizzle-orm/node-postgres", () => ({ drizzle: vi.fn(() => ({ modo: "pg" })) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("DATABASE_URL", undefined);
  vi.stubEnv("DATABASE_URL_UNPOOLED", undefined);
  vi.stubEnv("CARDAPIO_BANCO_LOCAL", undefined);
  vi.stubEnv("CARDAPIO_PGLITE_DIR", undefined);
  vi.stubEnv("CARDAPIO_PGLITE_MODELO", "");
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("CARDAPIO_BANCO_PREVIEW", undefined);
});

afterEach(async () => {
  await fecharBanco();
  vi.unstubAllEnvs();
});

describe("conexão do banco", () => {
  it("migra por uma conexão própria e curta pela URL direta, e o site usa o pool da pooled", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://ep-x-pooler.neon.tech/cardapio");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgres://ep-x.neon.tech/cardapio");
    const [primeiro, segundo] = await Promise.all([obterBanco(), obterBanco()]);
    expect(primeiro).toBe(segundo);
    expect(drivers.construirMigrador).toHaveBeenCalledExactlyOnceWith({ connectionString: "postgres://ep-x.neon.tech/cardapio" });
    expect(drivers.aplicar).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ query: drivers.migrador.query }), [], { podeAplicar: true });
    expect(drivers.migrador.end).toHaveBeenCalledOnce();
    expect(drivers.construirPool).toHaveBeenCalledExactlyOnceWith({ connectionString: "postgres://ep-x-pooler.neon.tech/cardapio" });
    await fecharBanco();
    expect(drivers.pool.end).toHaveBeenCalledOnce();
  });

  it.each([
    ["preview sem banco próprio só confere", "preview", undefined, false],
    ["preview com banco próprio declarado migra", "preview", "1", true],
    ["produção na Vercel migra", "production", undefined, true],
  ])("%s", async (_caso, vercel, bancoPreview, podeAplicar) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://ep-x-pooler.neon.tech/cardapio");
    vi.stubEnv("VERCEL_ENV", vercel);
    vi.stubEnv("CARDAPIO_BANCO_PREVIEW", bancoPreview);
    await obterBanco();
    expect(drivers.aplicar).toHaveBeenCalledExactlyOnceWith(expect.anything(), [], { podeAplicar });
  });

  it("sem a URL direta, migra pela DATABASE_URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    await obterBanco();
    expect(drivers.construirMigrador).toHaveBeenCalledWith({ connectionString: "postgres://localhost/cardapio" });
  });

  it("fecha a conexão das migrations quando elas falham, não abre o pool e tenta de novo depois", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    drivers.aplicar.mockRejectedValueOnce(new Error("canceling statement due to lock timeout"));
    await expect(obterBanco()).rejects.toThrow("lock timeout");
    expect(drivers.migrador.end).toHaveBeenCalledOnce();
    expect(drivers.construirPool).not.toHaveBeenCalled();
    await obterBanco();
    expect(drivers.aplicar).toHaveBeenCalledTimes(2);
    expect(drivers.construirPool).toHaveBeenCalledOnce();
  });

  it("exige opção explícita para usar disco em produção sem Postgres", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(obterBanco()).rejects.toThrow("DATABASE_URL");
    vi.stubEnv("CARDAPIO_BANCO_LOCAL", "1");
    await obterBanco();
    expect(drivers.mkdir).toHaveBeenCalledWith(resolve(".dados"), { recursive: true });
    expect(drivers.construirLite).toHaveBeenCalledWith(resolve(".dados/pglite"));
  });

  it.each([
    ["relativo", "dados locais/cardapio", resolve("dados locais/cardapio")],
    ["absoluto", resolve("../banco local/pglite"), resolve("../banco local/pglite")],
    ["em branco", "   ", resolve(".dados/pglite")],
  ])("resolve CARDAPIO_PGLITE_DIR com caminho %s", async (_tipo, configurado, esperado) => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CARDAPIO_PGLITE_DIR", configurado);
    await obterBanco();
    expect(drivers.mkdir).toHaveBeenCalledExactlyOnceWith(dirname(esperado), { recursive: true });
    expect(drivers.construirLite).toHaveBeenCalledExactlyOnceWith(esperado);
  });

  it("usa memória nos testes e reabre após falha de migração", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/cardapio");
    vi.stubEnv("CARDAPIO_PGLITE_DIR", "dados locais/pglite");
    drivers.migrarLite.mockRejectedValueOnce(new Error("migration falhou"));
    await expect(obterBanco()).rejects.toThrow("migration falhou");
    expect(drivers.lite.close).toHaveBeenCalledOnce();
    await obterBanco();
    expect(drivers.construirLite.mock.calls).toEqual([[{ loadDataDir: undefined }], [{ loadDataDir: undefined }]]);
    expect(drivers.construirMigrador).not.toHaveBeenCalled();
    expect(drivers.construirPool).not.toHaveBeenCalled();
    expect(drivers.mkdir).not.toHaveBeenCalled();
  });

  it("nos testes carrega a cópia do banco modelo (sem initdb) e ainda roda as migrations", async () => {
    vi.stubEnv("CARDAPIO_PGLITE_MODELO", "C:/tmp/modelo.tar");
    drivers.readFile.mockResolvedValueOnce(Buffer.from("tar"));
    await obterBanco();
    expect(drivers.readFile).toHaveBeenCalledExactlyOnceWith("C:/tmp/modelo.tar");
    const [[opcoes]] = drivers.construirLite.mock.calls as [[{ loadDataDir: Blob }]];
    await expect(opcoes.loadDataDir.text()).resolves.toBe("tar");
    expect(drivers.migrarLite).toHaveBeenCalledOnce();
  });

  it("fora dos testes ignora o banco modelo", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CARDAPIO_PGLITE_MODELO", "C:/tmp/modelo.tar");
    await obterBanco();
    expect(drivers.readFile).not.toHaveBeenCalled();
    expect(drivers.construirLite).toHaveBeenCalledExactlyOnceWith(resolve(".dados/pglite"));
  });
});
