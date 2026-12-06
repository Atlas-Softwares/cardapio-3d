"use server";

import { atenderChamado, lerPainelChamados, mesaAceitaChamados, registrarChamado, salvarConfiguracaoMesas } from "@/server/repositorios/chamados";
import type { ConfiguracaoMesas, MotivoChamado } from "../models/chamados";

/** Confere a mesa pública. */
export async function consultarMesa(slug: string, mesa: number) {
  return mesaAceitaChamados(slug, mesa);
}

/** Envia um chamado para a mesa. */
export async function enviarChamado(slug: string, mesa: number, motivo: MotivoChamado) {
  return registrarChamado(slug, mesa, motivo);
}

/** Lê a fila e a configuração autorizadas. */
export async function consultarChamados(slug: string) {
  return lerPainelChamados(slug);
}

/** Persiste a configuração do restaurante da sessão. */
export async function configurarMesas(slug: string, configuracao: ConfiguracaoMesas) {
  await salvarConfiguracaoMesas(slug, configuracao);
}

/** Marca o chamado como atendido. */
export async function concluirChamado(slug: string, id: string) {
  return atenderChamado(slug, id);
}
