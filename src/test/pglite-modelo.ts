// Banco modelo dos testes (globalSetup do Vitest): roda UMA vez por execução, antes dos workers.
// Cria um PGlite com todas as migrations e grava uma cópia do diretório de dados; cada arquivo de
// teste carrega essa cópia (src/server/db/cliente.ts) em vez de criar o cluster do zero.
//
// Por quê: o initdb do PGlite custa ~1,6 s por arquivo sozinho e passa de 4 s com 4 workers; com
// a suíte inteira e outros agentes na máquina, o beforeAll chegava aos 10 s do hookTimeout e o
// arquivo falhava na carga (visto em painel-idiomas.test.ts). Carregar a cópia leva ~0,25 s.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** Caminho do tar com o banco já migrado (nos testes o PGlite é usado mesmo com DATABASE_URL). */
    pgliteModelo: string;
  }
}

/** Cria o banco modelo, entrega o caminho aos workers e o apaga ao final. */
export default async function prepararBancoModelo(projeto: TestProject) {
  // Pasta própria por execução: outras worktrees e agentes podem rodar testes ao mesmo tempo.
  const pasta = await mkdtemp(join(tmpdir(), "cardapio-pglite-"));
  const caminho = join(pasta, "modelo.tar");
  const cliente = new PGlite();
  try {
    await migrate(drizzle(cliente), { migrationsFolder: resolve("drizzle") });
    // Sem compressão: descompactar em cada worker custaria mais do que ler o arquivo.
    const copia = await cliente.dumpDataDir("none");
    await writeFile(caminho, Buffer.from(await copia.arrayBuffer()));
  } finally {
    await cliente.close();
  }
  projeto.provide("pgliteModelo", caminho);
  return () => rm(pasta, { recursive: true, force: true });
}
