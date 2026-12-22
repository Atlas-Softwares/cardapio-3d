/** Opções de atendimento da mesa. */
export const MOTIVOS = { garcom: "Chamar o garçom", conta: "Pedir a conta" } as const;

/** Motivo registrado. */
export type MotivoChamado = keyof typeof MOTIVOS;

/** Aviso mostrado ao cliente depois do pedido (o texto vem do dicionário do idioma). */
export type AvisoChamado = "enviado" | "aberto" | "aguarde";

/** Erro mostrado ao cliente ao pedir atendimento (o texto vem do dicionário do idioma). */
export type ErroChamado = "indisponivel" | "falhou";

/** Intervalo mínimo por mesa. */
export const INTERVALO_CHAMADO_MS = 60_000;

/** Configuração de mesas por restaurante. */
export type ConfiguracaoMesas = {
  /** Quantidade de mesas numeradas. */
  quantidade: number;
  /** Se o público pode enviar chamados. */
  habilitado: boolean;
};

/** Registro em espera. */
export type ChamadoAberto = {
  /** Identificador do chamado. */
  id: string;
  /** Número da mesa. */
  mesa: number;
  /** Tipo de atendimento. */
  motivo: MotivoChamado;
  /** Instante de criação em milissegundos. */
  criado: number;
};

/** Resultado público da tentativa. */
export type ResultadoChamado =
  | { /** Chamado gravado. */ tipo: "enviado" }
  | { /** Mesa ou restaurante sem chamados. */ tipo: "indisponivel" }
  | { /** Motivo do bloqueio. */ tipo: "aberto" | "aguarde"; /** Espera restante em milissegundos. */ espera: number };

/** Valida um número de mesa ou um total de mesas. */
export function lerMesa(valor: unknown): number | null {
  if (typeof valor === "string" && /^[1-9][0-9]{0,2}$/.test(valor)) return Number(valor);
  if (typeof valor === "number" && Number.isInteger(valor) && valor >= 1 && valor <= 999) return valor;
  return null;
}

/** Restringe os motivos aceitos pela ação pública. */
export function ehMotivo(valor: unknown): valor is MotivoChamado {
  return valor === "garcom" || valor === "conta";
}

/** Formata o tempo em fila para a equipe. */
export function tempoDeEspera(criado: number, agora: number): string {
  const minutos = Math.floor(Math.max(0, agora - criado) / 60_000);
  return minutos === 0 ? "Há menos de 1 min" : `Há ${minutos} min`;
}

/**
 * Texto do anúncio para a equipe quando chegam chamados que ainda não estavam na fila.
 * Na primeira leitura (`conhecidos` indefinido) não anuncia: a fila já aparece na tela.
 */
export function anuncioDeNovos(conhecidos: ReadonlySet<string> | undefined, chamados: ChamadoAberto[]): string {
  if (!conhecidos) return "";
  const novos = chamados.filter(({ id }) => !conhecidos.has(id));
  if (novos.length === 0) return "";
  if (novos.length === 1) return `Novo chamado: mesa ${novos[0].mesa}, ${MOTIVOS[novos[0].motivo]}.`;
  return `${novos.length} novos chamados.`;
}
