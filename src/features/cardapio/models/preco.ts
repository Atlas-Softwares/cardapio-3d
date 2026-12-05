// Formatação de preços do cardápio. Os preços são guardados em centavos
// (inteiros) para evitar erros de arredondamento com números decimais.

/** Formatador de moeda brasileira, criado uma vez e reutilizado. */
const formatadorBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Converte um preço em centavos para o texto em reais (ex.: 2590 → "R$ 25,90").
 * Valores inválidos (negativos, não inteiros ou não finitos) disparam erro:
 * um preço errado no cardápio é pior que uma falha visível no desenvolvimento.
 */
export function formatarPreco(precoCentavos: number): string {
  if (!Number.isInteger(precoCentavos) || precoCentavos < 0) {
    throw new RangeError(`Preço inválido: ${precoCentavos} (use centavos inteiros e não negativos).`);
  }
  return formatadorBRL.format(precoCentavos / 100);
}
