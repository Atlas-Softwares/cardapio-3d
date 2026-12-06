import "server-only";
// Verificações feitas por GET /api/saude: banco, armazenamento e variáveis de ambiente.
// Erros vão para o log do servidor (Vercel → Logs); a resposta só diz "ok" ou "erro".
import { randomUUID } from "node:crypto";
import { BlobNotFoundError, head } from "@vercel/blob";
import { bigint, integer, pgSchema, text } from "drizzle-orm/pg-core";
import { desc } from "drizzle-orm";
import { obterBanco } from "@/server/db/cliente";
// Caminho relativo: o diário vai junto no bundle da função (o import é estático).
import diario from "../../../../drizzle/meta/_journal.json";
import {
  configurada, migrationPelaData, ultimaDoDiario, versaoDoDeploy,
  type RelatorioSaude, type SaudeArmazenamento, type SaudeBanco,
} from "../models/saude";

/** Tempo máximo de cada verificação (o Neon pode levar alguns segundos para acordar). */
export const PRAZO_VERIFICACAO_MS = 8000;

/** Tabela onde o Drizzle registra as migrations aplicadas (schema "drizzle", padrão do migrator). */
const migracoesAplicadas = pgSchema("drizzle").table("__drizzle_migrations", {
  /** Sequencial da aplicação. */
  id: integer().primaryKey(),
  /** Hash do SQL aplicado. */
  hash: text().notNull(),
  /** `when` do diário da migration aplicada. */
  createdAt: bigint("created_at", { mode: "number" }),
});

/** Falha se a promessa não terminar no prazo. */
async function comPrazo<T>(promessa: Promise<T>, ms = PRAZO_VERIFICACAO_MS): Promise<T> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new Error(`Sem resposta em ${ms} ms.`)), ms);
  });
  try {
    return await Promise.race([promessa, limite]);
  } finally {
    clearTimeout(relogio);
  }
}

/** Registra no log só a mensagem (sem pilha nem objetos que possam carregar a URL do banco). */
function registrar(parte: string, erro: unknown) {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  console.error(`[saude] ${parte}: ${mensagem.replace(/postgres(ql)?:\/\/\S+/gi, "postgres://***")}`);
}

/** Conecta (aplicando migrations, como o site faz) e lê a última migration registrada. */
export async function verificarBanco(): Promise<SaudeBanco> {
  const migrationDoCodigo = ultimaDoDiario(diario.entries);
  try {
    const [ultima] = await comPrazo((async () => {
      const banco = await obterBanco();
      return banco.select({ criadaEm: migracoesAplicadas.createdAt }).from(migracoesAplicadas)
        .orderBy(desc(migracoesAplicadas.createdAt)).limit(1);
    })());
    return { situacao: "ok", ultimaMigration: migrationPelaData(diario.entries, ultima?.criadaEm ?? null), migrationDoCodigo };
  } catch (erro) {
    registrar("banco", erro);
    return { situacao: "erro", ultimaMigration: null, migrationDoCodigo };
  }
}

/**
 * Sem token, o armazenamento é o disco local. Com token, consulta (head) uma chave que não existe:
 * "não encontrado" prova que o store respondeu e aceitou o token, sem gravar nada.
 */
export async function verificarArmazenamento(token = process.env.BLOB_READ_WRITE_TOKEN): Promise<SaudeArmazenamento> {
  if (!configurada(token)) return { tipo: "local", situacao: "ok" };
  try {
    await head(`saude/${randomUUID()}.txt`, { token, abortSignal: AbortSignal.timeout(PRAZO_VERIFICACAO_MS) });
    return { tipo: "blob", situacao: "ok" };
  } catch (erro) {
    if (erro instanceof BlobNotFoundError) return { tipo: "blob", situacao: "ok" };
    registrar("armazenamento", erro);
    return { tipo: "blob", situacao: "erro" };
  }
}

/** Monta o relatório completo, com banco e Blob verificados em paralelo. */
export async function montarRelatorio(ambiente: NodeJS.ProcessEnv = process.env): Promise<RelatorioSaude> {
  const [banco, armazenamento] = await Promise.all([verificarBanco(), verificarArmazenamento(ambiente.BLOB_READ_WRITE_TOKEN)]);
  return {
    ok: banco.situacao === "ok" && armazenamento.situacao === "ok",
    versao: versaoDoDeploy(ambiente.VERCEL_GIT_COMMIT_SHA),
    banco,
    armazenamento,
    segredoQrConfigurado: configurada(ambiente.CARDAPIO_SEGREDO_QR),
    siteUrlConfigurada: configurada(ambiente.NEXT_PUBLIC_SITE_URL),
  };
}
