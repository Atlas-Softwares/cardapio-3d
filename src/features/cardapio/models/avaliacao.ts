// Regras do link de avaliação no Google, usado no QR Code do cabeçalho
// (docs/ESCOPO.md, item 7).

/**
 * Domínios aceitos para o link de avaliação (o próprio domínio e seus subdomínios).
 * DECISÃO: só domínios do Google. O QR Code diz "Avalie-nos no Google"; aceitar
 * qualquer domínio permitiria apontar o QR de um cardápio para uma página falsa
 * (phishing) quando o link passar a vir do painel. Abrir para outros sites
 * (TripAdvisor, iFood...) é uma decisão de produto para depois.
 * Formatos comuns: https://g.page/r/<id>/review, https://search.google.com/local/writereview?placeid=<id>.
 */
export const DOMINIOS_AVALIACAO_PERMITIDOS = ["google.com", "google.com.br", "g.page", "goo.gl"] as const;

/** Diz se o host é um dos domínios permitidos ou um subdomínio deles. */
function hostPermitido(host: string): boolean {
  return DOMINIOS_AVALIACAO_PERMITIDOS.some((dominio) => host === dominio || host.endsWith(`.${dominio}`));
}

/**
 * Valida o link de avaliação e devolve a URL normalizada, ou `null` se não puder ser usada.
 * Exige `https:`, domínio do Google, porta padrão e nenhum usuário/senha embutido na URL.
 * Sem link válido o QR Code simplesmente não aparece.
 */
export function validarLinkAvaliacao(url: string | null | undefined): string | null {
  if (!url) return null;

  let analisada: URL;
  try {
    analisada = new URL(url.trim());
  } catch {
    return null;
  }

  if (analisada.protocol !== "https:") return null;
  if (analisada.username || analisada.password) return null;
  if (analisada.port !== "") return null;
  if (!hostPermitido(analisada.hostname.toLowerCase())) return null;

  return analisada.toString();
}
