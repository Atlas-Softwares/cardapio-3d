import "server-only";
import { consultarJanela, consumirJanela, limparContadoresVencidos } from "./limite-janela";

// DECISÃO: limites por admin (usuário), e não por restaurante nem por IP: quem envia arquivos
// já entrou no painel, então o abuso possível é de uma conta (roubada ou com script) enchendo o
// armazenamento. 120 arquivos por hora cobrem o cadastro de um cardápio inteiro de uma vez
// (foto, GLB e USDZ de 40 pratos); 2 GB por dia cobrem esse cadastro com arquivos grandes.
/** Arquivos por admin na janela de 1 hora. */
export const LIMITE_ENVIOS_HORA = 120;
/** Bytes por admin na janela de 1 dia (2 GB decimais; cabe na coluna integer do contador). */
export const LIMITE_BYTES_DIA = 2_000_000_000;
/** Janela da contagem de arquivos. */
export const JANELA_ENVIOS_MS = 60 * 60 * 1000;
/** Janela da contagem de bytes. */
export const JANELA_BYTES_MS = 24 * 60 * 60 * 1000;

/** Recusa por limite de envio, com a mensagem que o painel mostra. */
export class LimiteEnvioError extends Error {}

/** Chave do contador de arquivos do admin (o id não é dado pessoal). */
function chaveArquivos(usuarioId: string) {
  return `envio:arquivos:${usuarioId}`;
}

/** Chave do contador de bytes do admin. */
function chaveBytes(usuarioId: string) {
  return `envio:bytes:${usuarioId}`;
}

/** Espera arredondada para cima, em minutos até 1 h e em horas acima disso. */
export function formatarEspera(ms: number) {
  if (ms <= 60 * 60 * 1000) {
    const minutos = Math.max(1, Math.ceil(ms / 60_000));
    return minutos === 1 ? "1 minuto" : `${minutos} minutos`;
  }
  const horas = Math.ceil(ms / (60 * 60 * 1000));
  return `${horas} horas`;
}

/** Mensagem da recusa por quantidade de arquivos. */
function mensagemArquivos(espera: number) {
  return `Limite de envios: ${LIMITE_ENVIOS_HORA} arquivos por hora. Tente de novo em ${formatarEspera(espera)}.`;
}

/** Mensagem da recusa por volume do dia. */
function mensagemBytes(espera: number) {
  return `Limite de envios: ${LIMITE_BYTES_DIA / 1_000_000_000} GB de arquivos por dia. Tente de novo em ${formatarEspera(espera)}.`;
}

/** Valida o tamanho declarado de um arquivo. */
function conferirBytes(bytes: number) {
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > LIMITE_BYTES_DIA) throw new LimiteEnvioError("Arquivo inválido.");
}

/**
 * Reserva o envio de um arquivo do admin: soma 1 no contador da hora e o tamanho no do dia.
 * Lança LimiteEnvioError quando algum passaria do limite. Chame depois de conferir a sessão.
 * DECISÃO: o arquivo recusado pelo volume do dia ainda conta na hora; isso só adianta a recusa.
 */
export async function reservarEnvio(usuarioId: string, bytes: number, agora = new Date()) {
  conferirBytes(bytes);
  await limparContadoresVencidos(agora);
  const esperaArquivos = await consumirJanela(chaveArquivos(usuarioId), LIMITE_ENVIOS_HORA, agora, JANELA_ENVIOS_MS);
  if (esperaArquivos !== null) throw new LimiteEnvioError(mensagemArquivos(esperaArquivos));
  const esperaBytes = await consumirJanela(chaveBytes(usuarioId), LIMITE_BYTES_DIA, agora, JANELA_BYTES_MS, bytes);
  if (esperaBytes !== null) throw new LimiteEnvioError(mensagemBytes(esperaBytes));
}

/**
 * Explica, sem somar nada, se `arquivos` envios com `bytes` no total passariam do limite do admin.
 * Devolve a mensagem da recusa, ou undefined quando cabem.
 */
export async function motivoDoLimite(usuarioId: string, arquivos: number, bytes: number, agora = new Date()) {
  const esperaArquivos = await consultarJanela(chaveArquivos(usuarioId), LIMITE_ENVIOS_HORA, agora, Math.max(1, arquivos));
  if (esperaArquivos !== null) return mensagemArquivos(esperaArquivos);
  const esperaBytes = await consultarJanela(chaveBytes(usuarioId), LIMITE_BYTES_DIA, agora, Math.max(1, bytes));
  if (esperaBytes !== null) return mensagemBytes(esperaBytes);
  return undefined;
}
