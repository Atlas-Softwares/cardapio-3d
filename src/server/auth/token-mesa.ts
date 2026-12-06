import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Token da mesa no QR (?mesa=N&t=...): prova que o link saiu do cartão impresso pelo
 * restaurante. Sem ele, ninguém chama o garçom de uma mesa só trocando o número na URL.
 * HMAC-SHA256 de "mesa:v2:slug:versao:mesa" com CARDAPIO_SEGREDO_QR, cortado em 128 bits (base64url, 22 caracteres).
 * A versão é a do restaurante (restaurantes.versao_qr): "Gerar novos QRs" no painel soma 1 e invalida só
 * os cartões daquele restaurante, sem trocar o segredo de todos.
 * DECISÃO: os tokens v1 ("mesa:v1:slug:mesa") deixam de valer; nenhum QR tinha sido impresso em produção.
 */

/** Tamanho mínimo do segredo configurado. */
export const TAMANHO_MINIMO_SEGREDO = 32;

/** Segredo fixo de desenvolvimento: só vale fora da produção real (QRs de teste). */
const SEGREDO_DESENVOLVIMENTO = "segredo-de-desenvolvimento-do-cardapio-3d-nao-use-em-producao";

/** Bytes do HMAC mantidos no token (128 bits). */
const BYTES_TOKEN = 16;

/** Evita repetir o mesmo aviso a cada requisição. */
let avisado = false;

/** Ambiente lido pelo token (parâmetro para os testes). */
type Ambiente = Partial<Record<"CARDAPIO_SEGREDO_QR" | "NODE_ENV" | "CARDAPIO_BANCO_LOCAL", string>>;

/**
 * Segredo dos tokens, ou null quando os chamados devem ficar desligados.
 * DECISÃO: na produção real (NODE_ENV=production sem CARDAPIO_BANCO_LOCAL=1), sem um segredo de
 * pelo menos 32 caracteres nenhum token vale e o botão "Chamar garçom" não aparece. Em dev, nos
 * testes e na demonstração local, usa um segredo de desenvolvimento e avisa no console.
 */
export function segredoDosQr(ambiente: Ambiente = process.env): string | null {
  const segredo = ambiente.CARDAPIO_SEGREDO_QR?.trim() ?? "";
  if (segredo.length >= TAMANHO_MINIMO_SEGREDO) return segredo;
  const producaoReal = ambiente.NODE_ENV === "production" && ambiente.CARDAPIO_BANCO_LOCAL !== "1";
  if (!avisado) {
    avisado = true;
    const motivo = segredo ? `tem menos de ${TAMANHO_MINIMO_SEGREDO} caracteres` : "não está configurado";
    if (producaoReal) {
      console.error(`[chamados] CARDAPIO_SEGREDO_QR ${motivo}: os chamados de mesa ficam desligados.`);
    } else if (ambiente.NODE_ENV !== "test") {
      console.warn(`[chamados] CARDAPIO_SEGREDO_QR ${motivo}: usando o segredo de desenvolvimento (não use em produção).`);
    }
  }
  return producaoReal ? null : SEGREDO_DESENVOLVIMENTO;
}

/** Permite repetir o aviso (só para testes). */
export function reiniciarAvisoSegredo() {
  avisado = false;
}

/** Calcula o HMAC da mesa na versão de QRs do restaurante. */
function assinar(segredo: string, slug: string, versao: number, mesa: number) {
  return createHmac("sha256", segredo).update(`mesa:v2:${slug}:${versao}:${mesa}`).digest().subarray(0, BYTES_TOKEN);
}

/** Diz se o texto tem o formato de um token (barato, sem segredo nem banco). */
export function pareceTokenMesa(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{22}$/.test(token);
}

/** Gera o token do cartão da mesa; null quando os chamados estão desligados por falta de segredo. */
export function gerarTokenMesa(slug: string, versao: number, mesa: number, segredo = segredoDosQr()): string | null {
  return segredo ? assinar(segredo, slug, versao, mesa).toString("base64url") : null;
}

/** Confere o token recebido em tempo constante; qualquer formato estranho é recusado. */
export function conferirTokenMesa(slug: string, versao: number, mesa: number, token: unknown, segredo = segredoDosQr()): boolean {
  if (!segredo || !pareceTokenMesa(token)) return false;
  const recebido = Buffer.from(token, "base64url");
  return recebido.length === BYTES_TOKEN && timingSafeEqual(recebido, assinar(segredo, slug, versao, mesa));
}
