import "server-only";
import { readMigrationFiles } from "drizzle-orm/migrator";

// Aplica as migrations do Drizzle no Postgres de produção sem depender de trava de sessão.
//
// Por quê: a DATABASE_URL do Neon na Vercel é a "pooled" (PgBouncer em modo transação). Nesse modo,
// cada comando fora de transação pode ir para outra conexão do servidor, e travas de SESSÃO
// (pg_advisory_lock/unlock) não funcionam: o unlock cai noutra conexão, a trava fica presa numa
// conexão que o PgBouncer mantém aberta, e todo cold start seguinte espera para sempre.
// A documentação do PgBouncer lista "session-level advisory locks" como incompatível com o modo transação.

/** Chave da trava das migrations (a mesma de antes, para não rodar junto com uma versão antiga). */
export const CHAVE_TRAVA_MIGRATIONS = 4203956;

/** Espera máxima pela trava antes de desistir com erro claro, em vez de travar o cold start. */
export const ESPERA_TRAVA_MIGRATIONS = "15s";

/** O que a função precisa de um cliente: `pg` (Client/PoolClient) e PGlite têm o mesmo formato. */
export type ExecutorSql = {
  /** Executa um comando com parâmetros posicionais ($1, $2...). */
  query(texto: string, parametros?: unknown[]): Promise<{ rows: unknown[] }>;
};

/** Migration lida da pasta drizzle/ (formato do readMigrationFiles). */
type Migration = ReturnType<typeof readMigrationFiles>[number];

/** Resultado: nada a fazer (caminho rápido, sem trava) ou quantas migrations foram aplicadas. */
export type ResultadoMigrations = { tipo: "em-dia" } | { tipo: "aplicadas"; total: number };

/** Lê as migrations da pasta, como o migrator do Drizzle. */
export function lerMigrations(migrationsFolder: string) {
  return readMigrationFiles({ migrationsFolder });
}

/** `created_at` da última migration aplicada, ou null se a tabela do Drizzle ainda não existe. */
async function ultimaAplicada(executor: ExecutorSql): Promise<number | null> {
  const existe = await executor.query("select to_regclass('drizzle.__drizzle_migrations') is not null as existe");
  if (!(existe.rows[0] as { existe: boolean }).existe) return null;
  const { rows } = await executor.query("select max(created_at) as ultima from drizzle.__drizzle_migrations");
  const ultima = (rows[0] as { ultima: string | number | null }).ultima;
  return ultima === null ? null : Number(ultima);
}

/**
 * Aplica as migrations que faltam com a mesma regra do Drizzle (pelo `created_at` da última).
 * 1. Caminho rápido: se a última do código já está aplicada, sai sem trava e sem transação.
 * 2. Senão, numa ÚNICA transação: pg_advisory_xact_lock (liberada sozinha no commit ou rollback,
 *    funciona com pooler), lock_timeout para não esperar para sempre, confere de novo (outra
 *    instância pode ter migrado enquanto esperava) e aplica.
 */
export async function aplicarMigrations(executor: ExecutorSql, migrations: Migration[]): Promise<ResultadoMigrations> {
  const ultimaDoCodigo = Math.max(...migrations.map(({ folderMillis }) => folderMillis));
  const antes = await ultimaAplicada(executor);
  if (antes !== null && antes >= ultimaDoCodigo) return { tipo: "em-dia" };
  await executor.query("begin");
  try {
    await executor.query(`set local lock_timeout = '${ESPERA_TRAVA_MIGRATIONS}'`);
    await executor.query("select pg_advisory_xact_lock($1)", [CHAVE_TRAVA_MIGRATIONS]);
    await executor.query("create schema if not exists drizzle");
    await executor.query(
      "create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
    );
    const aplicada = (await ultimaAplicada(executor)) ?? -1;
    let total = 0;
    for (const migration of migrations) {
      if (aplicada >= migration.folderMillis) continue;
      for (const comando of migration.sql) await executor.query(comando);
      await executor.query("insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)", [migration.hash, migration.folderMillis]);
      total += 1;
    }
    await executor.query("commit");
    return total ? { tipo: "aplicadas", total } : { tipo: "em-dia" };
  } catch (erro) {
    await executor.query("rollback").catch(() => undefined);
    throw erro;
  }
}

/**
 * URL para as migrations: a direta (sem pooler) quando existe. A integração do Neon na Vercel
 * cria DATABASE_URL (pooled) e DATABASE_URL_UNPOOLED (direta). O site continua na pooled.
 */
export function urlDasMigrations(ambiente: Record<string, string | undefined> = process.env) {
  return ambiente.DATABASE_URL_UNPOOLED?.trim() || ambiente.DATABASE_URL?.trim() || null;
}
