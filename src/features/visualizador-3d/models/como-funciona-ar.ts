// Lembra se o cliente já viu a folha "Como funciona" antes de abrir a câmera
// (docs/DESIGN.md, seção 6, tela 5: só na primeira vez).

/** Chave no localStorage. Uma só para todos os restaurantes: o gesto é o mesmo em todos. */
export const CHAVE_COMO_FUNCIONA_AR = "cardapio3d:como-funciona-ar-visto";

/** Parte do Storage que usamos (facilita testar com um objeto simples). */
export type ArmazenamentoSimples = Pick<Storage, "getItem" | "setItem">;

/**
 * Diz se a folha já foi vista. Sem armazenamento (servidor) ou com ele bloqueado
 * (navegação privada antiga), considera que não foi vista: mostrar de novo não faz mal.
 */
export function jaViuComoFunciona(armazenamento: ArmazenamentoSimples | null | undefined): boolean {
  try {
    return armazenamento?.getItem(CHAVE_COMO_FUNCIONA_AR) === "1";
  } catch {
    return false;
  }
}

/** Registra que a folha foi vista; ignora armazenamento cheio ou bloqueado. */
export function marcarComoFuncionaVisto(armazenamento: ArmazenamentoSimples | null | undefined): void {
  try {
    armazenamento?.setItem(CHAVE_COMO_FUNCIONA_AR, "1");
  } catch {
    // Sem onde guardar: a folha aparece de novo na próxima vez, o que é aceitável.
  }
}

/** Situação do botão "Ver na minha mesa", calculada a partir da carga 3D e do AR. */
export type SituacaoVerNaMesa = "oculto" | "preparando" | "pronto";

/**
 * Decide o botão "Ver na minha mesa":
 * - oculto: o cadastro não permite AR, a carga falhou ou o aparelho não abre AR
 *   (aí aparece o aviso e o 3D continua na página);
 * - preparando: o 3D ainda está baixando ou o suporte a AR ainda está sendo conferido;
 * - pronto: pode abrir a câmera agora, no toque.
 * Na capa (nada baixado) o botão fica "pronto": o toque começa a carga.
 */
export function situacaoVerNaMesa(
  arPermitido: boolean,
  carga: "capa" | "carregando" | "pronto" | "erro",
  ar: "ar-indisponivel" | "ar-falhou" | "disponivel" | "verificando",
): SituacaoVerNaMesa {
  if (!arPermitido || carga === "erro") return "oculto";
  if (carga === "capa") return "pronto";
  if (carga === "carregando") return "preparando";
  if (ar === "disponivel") return "pronto";
  if (ar === "verificando") return "preparando";
  return "oculto";
}
