// Horário de funcionamento do restaurante: um turno por dia da semana, no horário de Brasília.
// Serve ao selo "Aberto agora/Fechado" do cardápio e desliga o "Chamar garçom" fora do horário.
// Sem dependências do Next: o schema e os scripts de banco importam este arquivo.

/** Um turno do dia, em "HH:MM" (24 h). */
export type Turno = {
  /** Hora em que abre. */
  abre: string;
  /** Hora em que fecha. Menor que `abre` atravessa a meia-noite; igual a `abre` = 24 h. */
  fecha: string;
};

/** Os 7 dias da semana, de domingo (0) a sábado (6); null = fechado no dia. */
export type HorarioSemana = (Turno | null)[];

/** Nomes dos dias, na ordem do `getDay()` (domingo = 0). */
export const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"] as const;

/** Rótulos curtos do painel, na mesma ordem. */
export const NOMES_DIAS_PAINEL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

/** Brasília não tem horário de verão desde 2019 (o mesmo fuso fixo das estatísticas). */
const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000;

/** Minutos de um dia. */
const DIA_MIN = 24 * 60;

/** Formato aceito para as horas. */
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Converte "HH:MM" em minutos desde a meia-noite. */
export function minutosDaHora(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/** Dia da semana (0 = domingo) e minutos desde a meia-noite, no horário de Brasília. */
export function momentoNoBrasil(agora: Date): { dia: number; minutos: number } {
  const local = new Date(agora.getTime() + FUSO_BRASILIA_MS);
  return { dia: local.getUTCDay(), minutos: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/**
 * Valida o horário vindo do painel. null/undefined = restaurante sem horário cadastrado
 * (sem selo no cardápio e garçom sem restrição de hora).
 * DECISÃO: um turno por dia, que pode atravessar a meia-noite (ex.: 18:00 às 02:00).
 */
export function validarHorarios(entrada: unknown): HorarioSemana | null {
  if (entrada === undefined || entrada === null) return null;
  if (!Array.isArray(entrada) || entrada.length !== 7) throw new Error("Horário inválido: informe os 7 dias da semana.");
  return entrada.map((turno, dia) => {
    if (turno === null) return null;
    const { abre, fecha } = (turno ?? {}) as Partial<Record<string, unknown>>;
    if (typeof turno !== "object" || Array.isArray(turno) || Object.keys(turno).some((chave) => chave !== "abre" && chave !== "fecha")
      || typeof abre !== "string" || typeof fecha !== "string" || !HORA.test(abre) || !HORA.test(fecha)) {
      throw new Error(`Horário inválido em ${NOMES_DIAS[dia]}: use horas como 08:00 e 22:30.`);
    }
    return { abre, fecha };
  });
}

/** Diz se o restaurante tem pelo menos um dia aberto. */
export function temAlgumTurno(horarios: HorarioSemana | null | undefined): horarios is HorarioSemana {
  return Boolean(horarios?.some(Boolean));
}

/** Situação do restaurante agora, para o selo do cardápio. */
export type SituacaoHorario =
  | { aberto: true; vinteQuatroHoras: boolean; fechaAs?: string }
  | { aberto: false; abreAs?: string; abreEm?: number };

/** Minutos de fim de um turno, contados a partir da abertura dele (24 h quando abre = fecha). */
function duracao(turno: Turno): number {
  const inicio = minutosDaHora(turno.abre);
  const fim = minutosDaHora(turno.fecha);
  return fim > inicio ? fim - inicio : fim + DIA_MIN - inicio;
}

/**
 * Situação no momento `agora`: aberto (e a hora de fechar) ou fechado (e quando abre).
 * `abreEm` é quantos dias faltam para a próxima abertura (0 = hoje, 1 = amanhã...).
 */
export function situacaoDoHorario(horarios: HorarioSemana, agora: Date): SituacaoHorario {
  const { dia, minutos } = momentoNoBrasil(agora);
  // O turno de hoje (desde que abriu) e o de ontem que atravessou a meia-noite.
  for (const [deslocamento, decorrido] of [[0, minutos - minutosDaHora(horarios[dia]?.abre ?? "00:00")],
    [-1, minutos + DIA_MIN - minutosDaHora(horarios[(dia + 6) % 7]?.abre ?? "00:00")]] as const) {
    const turno = horarios[(dia + 7 + deslocamento) % 7];
    if (!turno || decorrido < 0 || decorrido >= duracao(turno)) continue;
    const vinteQuatroHoras = turno.abre === turno.fecha;
    return vinteQuatroHoras ? { aberto: true, vinteQuatroHoras } : { aberto: true, vinteQuatroHoras, fechaAs: turno.fecha };
  }
  for (let dias = 0; dias <= 7; dias++) {
    const turno = horarios[(dia + dias) % 7];
    if (turno && (dias > 0 || minutosDaHora(turno.abre) > minutos)) return { aberto: false, abreAs: turno.abre, abreEm: dias };
  }
  return { aberto: false };
}

/**
 * Diz se aceita chamados agora: sem horário cadastrado vale sempre; com horário, só aberto.
 * DECISÃO: horário com todos os dias fechados conta como "sem horário" (não desliga o garçom).
 */
export function abertoParaChamados(horarios: HorarioSemana | null | undefined, agora: Date): boolean {
  return !temAlgumTurno(horarios) || situacaoDoHorario(horarios, agora).aberto;
}

/** Texto do selo: "Aberto agora · fecha às 23:00", "Fechado · abre amanhã às 11:00". */
export function textoDoHorario(situacao: SituacaoHorario, hoje: number): { titulo: string; detalhe?: string } {
  if (situacao.aberto) {
    return { titulo: "Aberto agora", detalhe: situacao.vinteQuatroHoras ? "24 horas" : `fecha às ${situacao.fechaAs}` };
  }
  if (situacao.abreAs === undefined || situacao.abreEm === undefined) return { titulo: "Fechado" };
  const quando = situacao.abreEm === 0 ? "hoje" : situacao.abreEm === 1 ? "amanhã" : NOMES_DIAS[(hoje + situacao.abreEm) % 7];
  return { titulo: "Fechado", detalhe: `abre ${quando} às ${situacao.abreAs}` };
}
