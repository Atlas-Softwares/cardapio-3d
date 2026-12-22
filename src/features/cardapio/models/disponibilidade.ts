// Disponibilidade do dia e destaques do cardápio.
// "Esgotado hoje" guarda o dia (horário de Brasília) da marcação: no dia seguinte o prato
// volta sozinho, sem ninguém precisar desmarcar.
// Caminho relativo, como em schema.ts: os scripts de banco carregam estes módulos fora do Next.
import { diaNoBrasil } from "../../estatisticas/models/evento";

/** Quantos pratos o restaurante pode destacar no topo do cardápio. */
export const LIMITE_DESTAQUES = 3;

/** Texto do selo e do aviso de prato esgotado. */
export const TEXTO_ESGOTADO = "Esgotado hoje";

/** Dia atual no horário de Brasília (AAAA-MM-DD). */
export function hojeNoBrasil(agora = new Date()): string {
  return diaNoBrasil(agora);
}

/**
 * Diz se o prato está esgotado no dia informado.
 * Sem `hoje` (renderização no servidor, antes de o navegador saber a data), vale a marcação
 * que o servidor entregou: a consulta pública só manda `esgotadoEm` quando ela é do dia.
 */
export function estaEsgotado(esgotadoEm: string | null | undefined, hoje: string | null): boolean {
  if (!esgotadoEm) return false;
  return hoje === null || esgotadoEm === hoje;
}
