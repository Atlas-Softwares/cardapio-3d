import "server-only";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { migrate as migrarLite } from "drizzle-orm/pglite/migrator";
import { Client, Pool } from "pg";
import { aplicarMigrations, lerMigrations, podeAplicarMigrations, urlDasMigrations } from "./migracoes";
import * as schema from "./schema";

const migrationsFolder = resolve("drizzle");

/** Inicializa o driver configurado e aplica o mesmo histórico de migrations. */
async function conectar() {
  if (process.env.NODE_ENV !== "test" && process.env.DATABASE_URL) {
    // DECISÃO: as migrations usam uma conexão própria e curta, pela URL direta quando existir
    // (DATABASE_URL_UNPOOLED), com trava de transação; o site usa o pool da DATABASE_URL (pooled).
    // Ver src/server/db/migracoes.ts e docs/DEPLOY.md ("Trava das migrations").
    // No preview da Vercel só migra com CARDAPIO_BANCO_PREVIEW=1 (banco só do preview).
    const migrador = new Client({ connectionString: urlDasMigrations() ?? process.env.DATABASE_URL });
    await migrador.connect();
    try {
      await aplicarMigrations(migrador, lerMigrations(migrationsFolder), { podeAplicar: podeAplicarMigrations() });
    } finally {
      await migrador.end().catch(() => undefined);
    }
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    return { banco: drizzlePg(pool, { schema }), fechar: () => pool.end() };
  }
  if (process.env.NODE_ENV === "production" && process.env.CARDAPIO_BANCO_LOCAL !== "1") {
    throw new Error("Configure DATABASE_URL em produção ou habilite CARDAPIO_BANCO_LOCAL=1 para a demonstração local.");
  }
  // DECISÃO: caminho relativo parte da raiz de execução. Valor em branco mantém o padrão.
  const caminho = process.env.NODE_ENV === "test" ? undefined :
    resolve(process.env.CARDAPIO_PGLITE_DIR?.trim() || ".dados/pglite");
  if (caminho) await mkdir(dirname(caminho), { recursive: true });
  const cliente = caminho ? new PGlite(caminho) : new PGlite({ loadDataDir: await bancoModeloDosTestes() });
  const banco = drizzleLite(cliente, { schema });
  try {
    await migrarLite(banco, { migrationsFolder });
  } catch (erro) {
    await cliente.close();
    throw erro;
  }
  return { banco, fechar: () => cliente.close() };
}

/**
 * Nos testes, cópia do banco já migrado que o globalSetup (src/test/pglite-modelo.ts) gravou.
 * DECISÃO: carregar a cópia (~0,25 s) evita o initdb do PGlite em cada arquivo (~1,6 s sozinho, bem
 * mais com a máquina carregada), que levava o beforeAll aos 10 s do hookTimeout. As migrations
 * continuam rodando por cima (nada a aplicar), então o caminho testado é o mesmo da aplicação.
 */
async function bancoModeloDosTestes() {
  const modelo = process.env.CARDAPIO_PGLITE_MODELO;
  return modelo ? new Blob([await readFile(modelo)]) : undefined;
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
