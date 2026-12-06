// Regras da página imprimível com os cartões de QR das mesas (um por mesa).

/** Quantas cópias do QR cabem numa folha (1 grande, 2 ou 4 menores). */
export const COPIAS_POR_FOLHA = [1, 2, 4] as const;

/** Uma das opções de cópias por folha. */
export type CopiasPorFolha = (typeof COPIAS_POR_FOLHA)[number];

/** Lê o número de cópias da URL; qualquer valor fora das opções vira 1. */
export function lerCopias(valor: string | undefined): CopiasPorFolha {
  const numero = Number(valor);
  return (COPIAS_POR_FOLHA as readonly number[]).includes(numero) ? (numero as CopiasPorFolha) : 1;
}

/** Host aceito para montar a origem (nome, IPv4 ou IPv6 entre colchetes, com porta opcional). */
const HOST_VALIDO = /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i;

/** Cabeçalhos usados para descobrir o endereço público do site. */
type CabecalhosOrigem = Pick<Headers, "get">;

/**
 * Descobre a origem pública do site (ex.: `https://cardapio.com.br`) para o QR.
 * DECISÃO: `NEXT_PUBLIC_SITE_URL` (se for uma URL http/https válida) vale mais que o
 * pedido, porque o QR impresso precisa do domínio definitivo. Em produção, o
 * fallback usa HTTPS e o cabeçalho Host. Nos demais ambientes, aceita o proxy local.
 */
export function origemDoSite(cabecalhos: CabecalhosOrigem, siteConfigurado = process.env.NEXT_PUBLIC_SITE_URL): string {
  if (siteConfigurado) {
    try {
      const url = new URL(siteConfigurado);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      // Valor inválido: cai para o host do pedido.
    }
  }
  // DECISÃO: sem URL configurada em produção, usa HTTPS e apenas o Host.
  const producao = process.env.NODE_ENV === "production";
  const hostDoPedido = cabecalhos.get("host") ?? "";
  const host = producao ? hostDoPedido.trim() :
    (cabecalhos.get("x-forwarded-host") ?? hostDoPedido).split(",")[0].trim();
  if (!HOST_VALIDO.test(host)) return "http://localhost:3000";
  const protocolo = producao || cabecalhos.get("x-forwarded-proto")?.split(",")[0].trim() === "https" ? "https" : "http";
  return `${protocolo}://${host}`;
}

/** Endereço público do cardápio do restaurante, que vai dentro do QR. */
export function urlDoCardapio(origem: string, restauranteSlug: string): string {
  return `${origem}/${encodeURIComponent(restauranteSlug)}`;
}

/** Endereço do cardápio já com a mesa, que vai no QR do cartão daquela mesa. */
export function urlDaMesa(origem: string, restauranteSlug: string, mesa: number, token?: string | null): string {
  // O token (assinatura do QR, base64url) só tem caracteres seguros na URL.
  const assinatura = token ? `&t=${encodeURIComponent(token)}` : "";
  return `${urlDoCardapio(origem, restauranteSlug)}?mesa=${mesa}${assinatura}`;
}

/** Números das mesas, de 1 até a quantidade configurada. */
export function numerosDasMesas(quantidade: number): number[] {
  return Array.from({ length: quantidade }, (_, indice) => indice + 1);
}

/** Separa os cartões em folhas com `porFolha` cartões (a última pode ficar incompleta). */
export function agruparEmFolhas<T>(itens: T[], porFolha: CopiasPorFolha): T[][] {
  const folhas: T[][] = [];
  for (let inicio = 0; inicio < itens.length; inicio += porFolha) folhas.push(itens.slice(inicio, inicio + porFolha));
  return folhas;
}
