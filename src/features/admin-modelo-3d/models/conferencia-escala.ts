import { conferirDimensoes } from "@/features/modelos-3d/models/escala";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";

/** Valida as medidas físicas fornecidas pelo formulário do produto. */
export function medidasValidas({ larguraCm, profundidadeCm, alturaCm }: DimensoesFisicas) {
  return [larguraCm, profundidadeCm, alturaCm].every((cm) => Number.isFinite(cm) && cm > 0);
}

/** Compara o GLB medido com as dimensões cadastradas quando elas estão completas. */
export function conferirGlb(medidas: DimensoesFisicas | undefined, dimensoes: DimensoesFisicas) {
  return medidas && medidasValidas(dimensoes) ? conferirDimensoes(medidas, dimensoes) : undefined;
}

/** Atualiza a validação e a disponibilidade conforme as medidas e os arquivos atuais. */
export function atualizarModelo(modelo: Modelo3D, dimensoes: DimensoesFisicas, medidas?: DimensoesFisicas) {
  const mudouMedidas = !Object.is(dimensoes.larguraCm, modelo.dimensoes.larguraCm) ||
    !Object.is(dimensoes.profundidadeCm, modelo.dimensoes.profundidadeCm) ||
    !Object.is(dimensoes.alturaCm, modelo.dimensoes.alturaCm);
  const glb = conferirGlb(medidas, dimensoes);
  let validacaoEscala = mudouMedidas && modelo.validacaoEscala !== "reprovada"
    ? "pendente" as const
    : modelo.validacaoEscala;

  if (glb?.status === "reprovada") {
    validacaoEscala = "reprovada";
  } else if (glb && validacaoEscala !== "validada-aparelho") {
    validacaoEscala = modelo.usdzUrl ? "pendente" : glb.status;
  }
  const arHabilitado = modelo.arHabilitado && medidasValidas(dimensoes) &&
    !mudouMedidas && validacaoEscala !== "reprovada";

  if (!mudouMedidas && validacaoEscala === modelo.validacaoEscala && arHabilitado === modelo.arHabilitado) {
    return modelo;
  }
  return { ...modelo, dimensoes, validacaoEscala, arHabilitado };
}
