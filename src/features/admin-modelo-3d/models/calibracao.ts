import type { DimensoesFisicas } from "@/shared/types/modelo-3d";

/** Faixa aceita para o diâmetro (ou a largura) real do prato, em centímetros. */
export const DIAMETRO_MINIMO_CM = 1;
export const DIAMETRO_MAXIMO_CM = 200;

/** Resultado da calibração: o fator aplicado ao arquivo e as medidas que ele passa a ter. */
export type Calibracao = {
  /** Fator uniforme (X, Y e Z) aplicado ao modelo. */
  fator: number;
  /** Medidas do modelo depois da escala, em cm com 1 casa (viram as medidas do produto). */
  dimensoes: DimensoesFisicas;
};

/** Arredonda para 1 casa decimal (precisão de milímetro, como no cadastro). */
function umaCasa(valor: number) {
  return Math.round(valor * 10) / 10;
}

/** Maior lado horizontal do modelo: o diâmetro de um prato redondo ou a largura de um retangular. */
export function diametroDoModelo(medidas: DimensoesFisicas): number {
  return Math.max(medidas.larguraCm, medidas.profundidadeCm);
}

/** Lê o diâmetro digitado (aceita vírgula) ou devolve null se for inválido. */
export function lerDiametro(texto: string): number | null {
  const valor = Number(texto.trim().replace(",", "."));
  return Number.isFinite(valor) && valor >= DIAMETRO_MINIMO_CM && valor <= DIAMETRO_MAXIMO_CM ? valor : null;
}

/**
 * Calcula a escala que deixa o modelo escaneado com o tamanho real do prato.
 * DECISÃO: a referência é o maior lado horizontal (diâmetro ou largura), a medida que o
 * restaurante consegue tirar com uma régua; altura e profundidade seguem na mesma proporção.
 */
export function calcularCalibracao(medidas: DimensoesFisicas, diametroRealCm: number): Calibracao {
  const atual = diametroDoModelo(medidas);
  if (!(atual > 0) || !Number.isFinite(atual)) throw new Error("Não foi possível medir o modelo enviado.");
  if (lerDiametro(String(diametroRealCm)) === null) {
    throw new Error(`Informe o tamanho real entre ${DIAMETRO_MINIMO_CM} e ${DIAMETRO_MAXIMO_CM} cm.`);
  }
  const fator = diametroRealCm / atual;
  return {
    fator,
    dimensoes: {
      larguraCm: umaCasa(medidas.larguraCm * fator),
      profundidadeCm: umaCasa(medidas.profundidadeCm * fator),
      alturaCm: Math.max(0.1, umaCasa(medidas.alturaCm * fator)),
    },
  };
}

/**
 * Medidas que vão para o produto: 2 casas, para a conferência de 2% continuar aprovando o arquivo
 * calibrado (1 casa reprovaria alturas pequenas por arredondamento).
 */
export function medidasDoProduto(medidas: DimensoesFisicas): DimensoesFisicas {
  const duasCasas = (valor: number) => Math.max(0.01, Math.round(valor * 100) / 100);
  return { larguraCm: duasCasas(medidas.larguraCm), profundidadeCm: duasCasas(medidas.profundidadeCm), alturaCm: duasCasas(medidas.alturaCm) };
}

/** Formata centímetros como no Brasil (vírgula, até 1 casa). */
export function formatarCm(valor: number): string {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(valor)} cm`;
}

/** Frase de conferência mostrada antes de aplicar. */
export function textoComparacao(medidas: DimensoesFisicas, diametroRealCm: number | null): string {
  const modelo = `Seu modelo mede ${formatarCm(diametroDoModelo(medidas))}`;
  return diametroRealCm === null ? `${modelo} de diâmetro (maior lado).` : `${modelo}; o prato real mede ${formatarCm(diametroRealCm)}.`;
}
