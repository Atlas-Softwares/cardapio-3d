"use server";

import { listarEstatisticas } from "@/server/repositorios/estatisticas";
import type { PeriodoEstatisticas } from "../models/estatisticas";

/** Entrega os contadores de um período após a autorização no repositório. */
export async function consultarEstatisticas(restaurante: string, periodo: PeriodoEstatisticas) {
  if (typeof restaurante !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(restaurante) ||
      restaurante.length > 80 || (periodo !== 7 && periodo !== 30)) {
    throw new Error("Consulta de estatísticas inválida.");
  }
  return listarEstatisticas(restaurante, periodo);
}
