"use server";

import { headers } from "next/headers";
import { atenderChamado, lerPainelChamados, mesaAceitaChamados, registrarChamado, salvarConfiguracaoMesas } from "@/server/repositorios/chamados";
import type { ConfiguracaoMesas, MotivoChamado } from "../models/chamados";

/** Confere a mesa pública e o token do QR dela. */
export async function consultarMesa(slug: string, mesa: number, token: string) {
  return mesaAceitaChamados(slug, mesa, token);
}

/** Envia um chamado para a mesa, com o token do QR e o IP da requisição para os limites. */
export async function enviarChamado(slug: string, mesa: number, motivo: MotivoChamado, token: string) {
  return registrarChamado(slug, mesa, motivo, token, await headers());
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
