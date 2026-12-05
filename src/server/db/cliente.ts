import "server-only";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { migrate as migrarPg } from "drizzle-orm/node-postgres/migrator";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { migrate as migrarLite } from "drizzle-orm/pglite/migrator";
import { Pool } from "pg";
import * as schema from "./schema";

const migrationsFolder = resolve("drizzle");

/** Inicializa o driver configurado e aplica o mesmo histórico de migrations. */
async function conectar() {
  if (process.env.NODE_ENV !== "test" && process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const banco = drizzlePg(pool, { schema });
    try {
      const cliente = await pool.connect();
      try {
        // Mantém o mesmo cliente durante a migration para serializar inicializações concorrentes.
        await cliente.query("select pg_advisory_lock(4203956)");
        try {
          await migrarPg(drizzlePg(cliente, { schema }), { migrationsFolder });
        } finally {
          await cliente.query("select pg_advisory_unlock(4203956)");
        }
      } finally {
        cliente.release();
      }
    } catch (erro) {
      await pool.end();
      throw erro;
    }
    return { banco, fechar: () => pool.end() };
  }
  if (process.env.NODE_ENV === "production" && process.env.CARDAPIO_BANCO_LOCAL !== "1") {
    throw new Error("Configure DATABASE_URL em produção ou habilite CARDAPIO_BANCO_LOCAL=1 para a demonstração local.");
  }
  // DECISÃO: caminho relativo parte da raiz de execução. Valor em branco mantém o padrão.
  const caminho = process.env.NODE_ENV === "test" ? undefined :
    resolve(process.env.CARDAPIO_PGLITE_DIR?.trim() || ".dados/pglite");
  if (caminho) await mkdir(dirname(caminho), { recursive: true });
  const cliente = new PGlite(caminho);
  const banco = drizzleLite(cliente, { schema });
  try {
    await migrarLite(banco, { migrationsFolder });
  } catch (erro) {
    await cliente.close();
    throw erro;
  }
  return { banco, fechar: () => cliente.close() };
}

/** Conexão reaproveitada inclusive após recarga de módulos em desenvolvimento. */
const estado = globalThis as typeof globalThis & {
  /** Inicialização compartilhada entre chamadas concorrentes. */
  bancoCardapio?: ReturnType<typeof conectar>;
};

/** Obtém uma conexão pronta e permite nova tentativa após erro na inicialização. */
export async function obterBanco() {
  estado.bancoCardapio ??= conectar().catch((erro) => {
    delete estado.bancoCardapio;
    throw erro;
  });
  return (await estado.bancoCardapio).banco;
}

/** Libera os recursos do driver ao encerrar scripts ou testes. */
export async function fecharBanco() {
  const conexao = estado.bancoCardapio;
  delete estado.bancoCardapio;
  if (conexao) await (await conexao).fechar();
}
