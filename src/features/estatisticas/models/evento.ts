/** Ações que podem incrementar os contadores do cardápio. */
export const TIPOS_EVENTO = ["ver-produto", "abrir-3d", "abrir-ar", "ar-indisponivel", "ar-falhou"] as const;

/** Tipo de contador aceito pelo servidor. */
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

/** Identidade pública do prato dentro do restaurante. */
export type ProdutoDoEvento = {
  /** Slug público do restaurante. */
  restaurante: string;
  /** Slug público do produto dentro do restaurante. */
  produto: string;
};

/** Corpo completo do evento anônimo. */
export type EventoCardapio = ProdutoDoEvento & {
  /** Contador a incrementar. */
  tipo: TipoEvento;
};

/** Aceita apenas o formato canônico dos slugs públicos. */
function slugValido(valor: unknown, maximo: number): valor is string {
  return typeof valor === "string" && valor.length <= maximo && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(valor);
}

/** DECISÃO: os períodos usam dias de calendário em UTC, inclusive o dia atual. */
export function diaEmUtc(agora: Date, diasAtras = 0) {
  const dia = new Date(agora);
  dia.setUTCDate(dia.getUTCDate() - diasAtras);
  return dia.toISOString().slice(0, 10);
}

/** Valida a forma exata do evento e descarta qualquer dado adicional. */
export function validarEvento(entrada: unknown): EventoCardapio | null {
  if (typeof entrada !== "object" || entrada === null || Object.keys(entrada).length !== 3) return null;
  const { restaurante, produto, tipo } = entrada as Record<string, unknown>;
  if (!slugValido(restaurante, 80) || !slugValido(produto, 100) ||
      !TIPOS_EVENTO.some((permitido) => permitido === tipo)) return null;
  return { restaurante, produto, tipo: tipo as TipoEvento };
}
