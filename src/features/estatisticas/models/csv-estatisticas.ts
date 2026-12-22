import type { EstatisticasPrato, PeriodoEstatisticas } from "./estatisticas";

/** Colunas da planilha, na ordem em que aparecem. */
const COLUNAS = [
  "Prato",
  "Visualizações",
  "Aberturas do 3D",
  "Toques em Ver na minha mesa",
  "AR indisponível",
  "Falhas ao abrir AR",
  "Taxa de abertura 3D (%)",
] as const;

/**
 * Protege a célula para o Excel/Sheets: aspas quando há separador, aspas ou quebra de linha,
 * e um apóstrofo antes de =, +, - ou @ para o nome do prato não virar fórmula.
 */
function celula(valor: string | number): string {
  let texto = String(valor);
  if (typeof valor === "string" && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Taxa em porcentagem com vírgula (padrão brasileiro), vazia sem visualizações. */
function taxa(prato: EstatisticasPrato): string {
  if (prato.visualizacoes === 0) return "";
  return ((prato.aberturas3d / prato.visualizacoes) * 100).toFixed(1).replace(".", ",");
}

/**
 * Monta o CSV das estatísticas: ponto e vírgula como separador e BOM no início,
 * para o Excel em português abrir com acentos e colunas certas.
 */
export function estatisticasParaCsv(pratos: readonly EstatisticasPrato[]): string {
  const linhas = [
    COLUNAS.join(";"),
    ...pratos.map((prato) => [
      celula(prato.nome),
      prato.visualizacoes,
      prato.aberturas3d,
      prato.toquesAr,
      prato.arIndisponivel,
      prato.arFalhou,
      taxa(prato),
    ].join(";")),
  ];
  return `\uFEFF${linhas.join("\r\n")}\r\n`;
}

/** Nome do arquivo: estatisticas-<restaurante>-<dias>-dias-<AAAA-MM-DD>.csv */
export function nomeArquivoCsv(restaurante: string, periodo: PeriodoEstatisticas, hoje = new Date()): string {
  const data = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(hoje);
  return `estatisticas-${restaurante}-${periodo}-dias-${data}.csv`;
}
