// Textos da conferência de tamanho em linguagem simples (docs/DESIGN.md, seção 7;
// Figma 10:193 e 10:329). O dono do restaurante lê "o modelo está maior que o prato",
// não "erro relativo de 180% no eixo X"; os números técnicos ficam recolhidos.
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";

import type { conferirGlb } from "./conferencia-escala";

/** Resultado da conferência do GLB, como devolvido por conferirGlb. */
export type Conferencia = NonNullable<ReturnType<typeof conferirGlb>>;

/** Tom do aviso: define cor e ícone (sempre com texto, nunca só cor). */
export type TomAviso = "sucesso" | "atencao" | "info";

/** Aviso mostrado no cartão "O tamanho do arquivo confere?". */
export type AvisoTamanho = {
  /** Tom do aviso. */
  tom: TomAviso;
  /** Frase curta em negrito. */
  titulo: string;
  /** Explicação com o próximo passo. */
  texto: string;
};

/** Nome de cada medida, como aparece no formulário. */
export const NOME_MEDIDA: Record<keyof DimensoesFisicas, string> = {
  larguraCm: "Largura",
  profundidadeCm: "Profundidade",
  alturaCm: "Altura",
};

/** Número em centímetros, com até 1 casa decimal (ex.: "6,8 cm"). */
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Formata uma medida em centímetros: 6.8 → "6,8 cm". */
export function formatarCm(cm: number): string {
  return `${numero.format(cm)} cm`;
}

/** Formata as 3 medidas: "10 × 6,8 × 4,4 cm". */
export function formatarMedidas({ larguraCm, profundidadeCm, alturaCm }: DimensoesFisicas): string {
  return `${[larguraCm, profundidadeCm, alturaCm].map((cm) => numero.format(cm)).join(" × ")} cm`;
}

/** Diferença em porcentagem, para os detalhes técnicos (ex.: "180%"). */
export const formatarPercentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format;

/** Complemento sobre o teste físico, que só o celular comprova. */
function sobreOTeste(modelo: Modelo3D): string {
  return modelo.validacaoEscala === "validada-aparelho"
    ? "Já foi testado no celular com um prato de verdade."
    : "Falta testar no celular (etapa 4).";
}

/**
 * Resume a conferência de tamanho para o dono do restaurante.
 * - Com o arquivo lido nesta sessão: compara as medidas e, se algo não bate, diz qual
 *   medida e se o modelo está maior ou menor que o prato.
 * - Com o arquivo já salvo (sem leitura local): usa o resultado guardado no servidor.
 */
export function avisoDoTamanho(
  modelo: Modelo3D,
  conferencia: Conferencia | undefined,
  medidasPreenchidas: boolean,
): AvisoTamanho {
  if (!medidasPreenchidas) {
    return {
      tom: "info",
      titulo: "Faltam as medidas do prato",
      texto: "Preencha largura, profundidade e altura na etapa 2 para conferir o tamanho do arquivo.",
    };
  }
  if (conferencia) {
    const diferentes = conferencia.eixos.filter(({ aprovado }) => !aprovado);
    if (diferentes.length > 0) {
      // A medida mais diferente explica o problema; as outras ficam na tabela.
      const pior = diferentes.reduce((a, b) => (b.erroRelativo > a.erroRelativo ? b : a));
      const sentido = pior.medidoCm > pior.esperadoCm ? "maior" : "menor";
      return {
        tom: "atencao",
        titulo: `O modelo está ${sentido} que o prato`,
        texto: `O arquivo mede ${formatarCm(pior.medidoCm)} de ${NOME_MEDIDA[pior.eixo].toLowerCase()}, ` +
          `mas você cadastrou ${formatarCm(pior.esperadoCm)}. ` +
          "Confira a medida ou peça um arquivo corrigido a quem fez o modelo.",
      };
    }
    const medidas = Object.fromEntries(conferencia.eixos.map(({ eixo, medidoCm }) => [eixo, medidoCm])) as DimensoesFisicas;
    return {
      tom: "sucesso",
      titulo: "O tamanho do arquivo confere",
      texto: `O arquivo 3D tem o mesmo tamanho do prato que você cadastrou: ${formatarMedidas(medidas)}. ${sobreOTeste(modelo)}`,
    };
  }
  if (modelo.validacaoEscala === "reprovada") {
    return {
      tom: "atencao",
      titulo: "O tamanho do arquivo não confere",
      texto: "O arquivo salvo não tem o tamanho do prato cadastrado. Confira as medidas ou troque o arquivo.",
    };
  }
  if (modelo.validacaoEscala === "pendente") {
    return {
      tom: "info",
      titulo: "O tamanho ainda não foi conferido",
      texto: "O tamanho é conferido quando você salva o produto.",
    };
  }
  return { tom: "sucesso", titulo: "O tamanho do arquivo confere", texto: `Conferido ao salvar. ${sobreOTeste(modelo)}` };
}
