/** Dietas disponíveis, na ordem de exibição. */
export const DIETAS = ["vegano", "vegetariano", "sem-gluten", "sem-lactose"] as const;

/** Alergênicos que o restaurante pode declarar no cardápio. */
export const ALERGENOS = ["gluten", "leite", "ovo", "amendoim", "castanhas", "soja", "peixe", "crustaceos"] as const;

/** Identificador de uma dieta. */
export type Dieta = (typeof DIETAS)[number];

/** Identificador de um alergênico. */
export type Alergeno = (typeof ALERGENOS)[number];

/** Rótulos exibidos no painel e no cardápio. */
export const ROTULO_DIETA: Record<Dieta, string> = {
  vegano: "Vegano", vegetariano: "Vegetariano", "sem-gluten": "Sem glúten", "sem-lactose": "Sem lactose",
};

/** Rótulos sob o título “Contém”. */
export const ROTULO_ALERGENO: Record<Alergeno, string> = {
  gluten: "Glúten", leite: "Leite", ovo: "Ovo", amendoim: "Amendoim",
  castanhas: "Castanhas", soja: "Soja", peixe: "Peixe", crustaceos: "Crustáceos",
};

/** Devolve a seleção conhecida, em ordem canônica e sem repetições. */
export function opcoesAlimentares<T extends string>(opcoes: readonly T[], entradas: readonly unknown[]): T[] {
  return opcoes.filter((opcao) => entradas.includes(opcao));
}

/** Valida a entrada da ação antes de gravar qualquer seleção. */
export function validarOpcoesAlimentares<T extends string>(opcoes: readonly T[], entradas: unknown): T[] | undefined {
  if (entradas === undefined) return undefined;
  if (!Array.isArray(entradas) || entradas.length > opcoes.length || entradas.some((item) => !opcoes.includes(item))) {
    throw new Error("Selecione apenas as opções disponíveis em Dietas e Contém.");
  }
  return opcoesAlimentares(opcoes, entradas);
}

/** Impede declarações incompatíveis entre as opções marcadas no mesmo cadastro. */
export function validarDeclaracoes(dietas: readonly Dieta[], alergenos: readonly Alergeno[]) {
  // DECISÃO: lactose e leite são declarações diferentes. Um alimento sem lactose pode conter leite.
  if ((dietas.includes("sem-gluten") && alergenos.includes("gluten")) ||
      ((dietas.includes("vegano") || dietas.includes("vegetariano")) &&
        (alergenos.includes("peixe") || alergenos.includes("crustaceos"))) ||
      (dietas.includes("vegano") && (alergenos.includes("leite") || alergenos.includes("ovo")))) {
    throw new Error("Selecione dietas compatíveis com os alergênicos marcados em Contém.");
  }
}
