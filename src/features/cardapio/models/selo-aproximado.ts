// Selo "3D aproximado" no cardápio público: avisa que o 3D do prato saiu do
// "Criar o 3D com uma foto" do painel, e não de um escaneamento ou de um arquivo de fornecedor.
import type { Modelo3D } from "@/shared/types/modelo-3d";

/**
 * Chave do selo no cardápio público.
 * DECISÃO DO ISAAC (pendente): mostrar ou não ao cliente que o 3D é aproximado. Fica
 * desligado até ele decidir; para ligar, troque para true (sem migration: a marca já vem
 * do banco, em medidas_arquivo.pratoDaFoto). O painel mostra a marca sempre.
 */
export const SELO_3D_APROXIMADO_LIGADO = false;

/** Diz se a página do produto mostra o selo: modelo feito de uma foto e chave ligada. */
export function mostrarSeloAproximado(modelo: Pick<Modelo3D, "pratoDaFoto">, ligado: boolean = SELO_3D_APROXIMADO_LIGADO): boolean {
  return ligado && modelo.pratoDaFoto === true;
}
