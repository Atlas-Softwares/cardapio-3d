// Relatório de saúde do deploy (GET /api/saude): o que está configurado e respondendo,
// sem segredos, endereços de serviço nem dados de restaurante.

/** Resultado de uma verificação. */
export type Situacao = "ok" | "erro";

/** Estado do banco de dados. */
export type SaudeBanco = {
  /** "ok" quando conecta, aplica as migrations e responde a uma consulta. */
  situacao: Situacao;
  /** Tag da última migration aplicada no banco (ex.: "0009_idiomas"); null se não deu para ler. */
  ultimaMigration: string | null;
  /** Tag da última migration que este código traz; diferente da aplicada = banco atrasado. */
  migrationDoCodigo: string;
};

/** Estado do armazenamento de fotos e modelos. */
export type SaudeArmazenamento = {
  /** "blob" com BLOB_READ_WRITE_TOKEN; senão "local" (disco, só serve fora da Vercel). */
  tipo: "blob" | "local";
  /** "ok" se o Blob respondeu (ou se é o disco local, que não precisa de rede). */
  situacao: Situacao;
};

/** Corpo JSON devolvido por /api/saude. */
export type RelatorioSaude = {
  /** true quando banco e armazenamento estão ok. */
  ok: boolean;
  /** Commit do deploy (7 caracteres de VERCEL_GIT_COMMIT_SHA) ou "local" fora da Vercel. */
  versao: string;
  /** Banco de dados. */
  banco: SaudeBanco;
  /** Armazenamento de arquivos. */
  armazenamento: SaudeArmazenamento;
  /** CARDAPIO_SEGREDO_QR existe (o valor nunca sai daqui). */
  segredoQrConfigurado: boolean;
  /** NEXT_PUBLIC_SITE_URL existe. */
  siteUrlConfigurada: boolean;
};

/** Entrada do diário de migrations do Drizzle (drizzle/meta/_journal.json). */
export type EntradaDiario = {
  /** Momento em que a migration foi gerada; o Drizzle grava esse número no banco ao aplicá-la. */
  when: number;
  /** Nome do arquivo da migration, sem ".sql". */
  tag: string;
};

/** Versão curta do deploy: 7 primeiros caracteres do commit, ou "local". */
export function versaoDoDeploy(sha: string | undefined): string {
  const limpo = sha?.trim();
  return limpo ? limpo.slice(0, 7) : "local";
}

/**
 * Nome da migration aplicada a partir do `created_at` que o Drizzle grava (é o `when` do diário).
 * DECISÃO: data que o diário não conhece (banco à frente do código) vira "desconhecida (<data>)",
 * em vez de null, para o diagnóstico mostrar que há algo aplicado.
 */
export function migrationPelaData(diario: readonly EntradaDiario[], criadaEm: number | null): string | null {
  if (criadaEm === null) return null;
  return diario.find(({ when }) => when === criadaEm)?.tag ?? `desconhecida (${criadaEm})`;
}

/** Última migration que o código traz (a de maior `when`). */
export function ultimaDoDiario(diario: readonly EntradaDiario[]): string {
  return diario.reduce<EntradaDiario | null>((maior, entrada) => !maior || entrada.when > maior.when ? entrada : maior, null)?.tag ?? "nenhuma";
}

/**
 * Status HTTP do relatório: 503 só quando o banco falha (sem banco o site não funciona).
 * DECISÃO: Blob fora do ar devolve 200 com `ok: false` e `armazenamento.situacao: "erro"`: o
 * cardápio ainda abre (só fotos e modelos enviados falham), e o monitor que olha o status
 * não deve tratar isso como site fora do ar.
 */
export function statusDaSaude(relatorio: RelatorioSaude): 200 | 503 {
  return relatorio.banco.situacao === "ok" ? 200 : 503;
}

/** Variável de ambiente presente e não vazia. */
export function configurada(valor: string | undefined): boolean {
  return Boolean(valor?.trim());
}
