// Regras da carga do 3D (ESCOPO §6: progresso e "Tentar de novo"): por que falhou
// e quanto mostrar no progresso. Sem React, para testar com valores simples.

/**
 * Por que a carga do 3D parou:
 * - "falha": o arquivo não veio ou não abriu (erro do model-viewer);
 * - "lento": nenhum progresso por {@link LIMITE_SEM_PROGRESSO_MS} (rede muito lenta ou parada);
 * - "sem-internet": o aparelho ficou sem conexão.
 */
export type MotivoFalha = "falha" | "lento" | "sem-internet";

/**
 * Tempo máximo sem nenhum avanço antes de desistir da carga.
 * DECISÃO: 30 s, contados desde o toque e zerados a cada avanço. Cobre também o
 * download da biblioteca do visualizador (que não informa progresso) num 3G fraco,
 * e evita o "Preparando… 40%" parado para sempre quando a rede cai sem erro.
 */
export const LIMITE_SEM_PROGRESSO_MS = 30_000;

/** Decide o motivo da falha: sem conexão vence os demais, porque muda o que o cliente faz. */
export function motivoDaFalha(online: boolean, travou: boolean): MotivoFalha {
  if (!online) return "sem-internet";
  return travou ? "lento" : "falha";
}

/**
 * Converte a fração do model-viewer (0 a 1) no percentual exibido.
 * DECISÃO: no máximo 99% até o evento "load": o download termina antes de o prato
 * aparecer (as texturas ainda são preparadas), e "100%" parado parece travado.
 * Valores fora da faixa ou inválidos viram 0 ou 99.
 */
export function percentualExibido(fracao: number): number {
  if (!Number.isFinite(fracao) || fracao <= 0) return 0;
  return Math.min(99, Math.round(fracao * 100));
}

/** Diz se o navegador informa estar conectado (sem a API, considera que sim). */
export function estaOnline(navegador: Pick<Navigator, "onLine"> | undefined): boolean {
  return navegador?.onLine !== false;
}
