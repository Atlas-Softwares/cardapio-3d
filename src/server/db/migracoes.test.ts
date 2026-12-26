// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aplicarMigrations, CHAVE_TRAVA_MIGRATIONS, ERRO_PREVIEW_SEM_BANCO_PROPRIO, lerMigrations, podeAplicarMigrations, urlDasMigrations,
  type ExecutorSql,
} from "./migracoes";

const migrations = lerMigrations(resolve("drizzle"));
const bancos: PGlite[] = [];

/** PGlite vazio em memória (um Postgres de verdade) com as chamadas observáveis. */
function novoBanco() {
  const banco = new PGlite();
  bancos.push(banco);
  const query = vi.fn((texto: string, parametros?: unknown[]) => banco.query(texto, parametros));
  return { banco, executor: { query } satisfies ExecutorSql, query };
}

/** Comandos executados, só o texto. */
const comandos = (query: ReturnType<typeof novoBanco>["query"]) => query.mock.calls.map(([texto]) => texto);

afterEach(async () => {
  await Promise.all(bancos.splice(0).map((banco) => banco.close()));
});

describe("aplicarMigrations", () => {
  it("banco vazio: aplica tudo numa transação com trava de transação e prazo, e registra no Drizzle", async () => {
    const { banco, executor, query } = novoBanco();
    expect(await aplicarMigrations(executor, migrations)).toEqual({ tipo: "aplicadas", total: migrations.length });
    const feitos = comandos(query);
    expect(feitos.indexOf("begin")).toBeLessThan(feitos.indexOf("select pg_advisory_xact_lock($1)"));
    expect(feitos).toContain("set local lock_timeout = '15s'");
    expect(feitos.at(-1)).toBe("commit");
    // Nenhuma trava de sessão (incompatível com o PgBouncer em modo transação).
    expect(feitos.some((texto) => /pg_advisory_(un)?lock\(/.test(texto))).toBe(false);
    expect(query).toHaveBeenCalledWith("select pg_advisory_xact_lock($1)", [CHAVE_TRAVA_MIGRATIONS]);
    const { rows } = await banco.query<{ total: number }>("select count(*)::int as total from drizzle.__drizzle_migrations");
    expect(rows[0].total).toBe(migrations.length);
    // A trava saiu com o commit: outra sessão consegue pegá-la na hora.
    const { rows: livre } = await banco.query<{ pegou: boolean }>("select pg_try_advisory_xact_lock($1) as pegou", [CHAVE_TRAVA_MIGRATIONS]);
    expect(livre[0].pegou).toBe(true);
  });

  it("em dia: caminho rápido, sem transação nem trava", async () => {
    const { executor, query } = novoBanco();
    await aplicarMigrations(executor, migrations);
    query.mockClear();
    expect(await aplicarMigrations(executor, migrations)).toEqual({ tipo: "em-dia" });
    expect(comandos(query).some((texto) => /begin|advisory/.test(texto))).toBe(false);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("aplica só as que faltam, pelo created_at da última, como o Drizzle", async () => {
    const { banco, executor } = novoBanco();
    await aplicarMigrations(executor, migrations.slice(0, -1));
    expect(await aplicarMigrations(executor, migrations)).toEqual({ tipo: "aplicadas", total: 1 });
    const { rows } = await banco.query<{ total: number }>("select count(*)::int as total from drizzle.__drizzle_migrations");
    expect(rows[0].total).toBe(migrations.length);
  });

  it("sem permissão (preview): em dia segue pelo caminho rápido; pendente falha sem alterar o banco", async () => {
    const { banco, executor, query } = novoBanco();
    await aplicarMigrations(executor, migrations.slice(0, -1));
    query.mockClear();
    await expect(aplicarMigrations(executor, migrations, { podeAplicar: false })).rejects.toThrow(ERRO_PREVIEW_SEM_BANCO_PROPRIO);
    expect(comandos(query).some((texto) => /begin|advisory|create (schema|table)|insert into/.test(texto))).toBe(false);
    const { rows } = await banco.query<{ total: number }>("select count(*)::int as total from drizzle.__drizzle_migrations");
    expect(rows[0].total).toBe(migrations.length - 1);
    // Banco vazio também não é criado.
    const vazio = novoBanco();
    await expect(aplicarMigrations(vazio.executor, migrations, { podeAplicar: false })).rejects.toThrow(/preview/);
    expect(comandos(vazio.query).some((texto) => /begin|create (schema|table)/.test(texto))).toBe(false);
    // Em dia: nada a aplicar, não falha.
    await aplicarMigrations(executor, migrations);
    expect(await aplicarMigrations(executor, migrations, { podeAplicar: false })).toEqual({ tipo: "em-dia" });
  });

  it("erro no meio: desfaz tudo (rollback) e repassa o erro", async () => {
    const { banco, executor } = novoBanco();
    const quebrada = [...migrations, { ...migrations.at(-1)!, folderMillis: Number.MAX_SAFE_INTEGER, sql: ["select * from tabela_que_nao_existe"] }];
    await expect(aplicarMigrations(executor, quebrada)).rejects.toThrow(/tabela_que_nao_existe/);
    const { rows } = await banco.query<{ existe: boolean }>("select to_regclass('drizzle.__drizzle_migrations') is not null as existe");
    expect(rows[0].existe).toBe(false);
  });
});

describe("urlDasMigrations", () => {
  it("prefere a URL direta do Neon e cai na DATABASE_URL", () => {
    expect(urlDasMigrations({ DATABASE_URL: "postgres://pooler", DATABASE_URL_UNPOOLED: " postgres://direta " })).toBe("postgres://direta");
    expect(urlDasMigrations({ DATABASE_URL: "postgres://pooler", DATABASE_URL_UNPOOLED: "" })).toBe("postgres://pooler");
    expect(urlDasMigrations({})).toBeNull();
  });
});

describe("podeAplicarMigrations", () => {
  it.each([
    [{}, true],
    [{ VERCEL_ENV: "production" }, true],
    [{ VERCEL_ENV: "development" }, true],
    [{ VERCEL_ENV: "preview" }, false],
    [{ VERCEL_ENV: "preview", CARDAPIO_BANCO_PREVIEW: "0" }, false],
    [{ VERCEL_ENV: "preview", CARDAPIO_BANCO_PREVIEW: "true" }, false],
    [{ VERCEL_ENV: " preview ", CARDAPIO_BANCO_PREVIEW: " 1 " }, true],
  ])("%o → %s", (ambiente, esperado) => {
    expect(podeAplicarMigrations(ambiente)).toBe(esperado);
  });
});
