// Diz se o endereço do QR da etapa "Testar no celular" funciona no celular
// (docs/ESCOPO.md §5): localhost só abre no próprio computador e sem HTTPS a câmera não abre.

/** "seguro": https; "local": só abre neste computador; "sem-https": abre, mas sem câmera (AR). */
export type SituacaoEndereco = "seguro" | "local" | "sem-https";

/** Nomes que sempre apontam para o próprio aparelho que abre o link. */
const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/** Classifica o endereço que vai no QR. Endereço inválido conta como local (não serve no celular). */
export function situacaoEndereco(url: string): SituacaoEndereco {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return "local";
  }
  const host = endereco.hostname.toLowerCase();
  if (HOSTS_LOCAIS.has(host) || host.endsWith(".localhost")) return "local";
  return endereco.protocol === "https:" ? "seguro" : "sem-https";
}

/** Origem do painel aberto agora (só no navegador); separada para os testes simularem outro endereço. */
export function origemDoNavegador(): string {
  return window.location.origin;
}
