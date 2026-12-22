import type { lerSessao } from "./sessao";

/** Resolve a área liberada para as credenciais atuais da sessão. */
export function destinoDaSessao(sessao: Awaited<ReturnType<typeof lerSessao>>) {
  if (!sessao) return "/painel/entrar";
  if (sessao.papel === "plataforma") return sessao.trocaObrigatoria ? "/painel/entrar" : "/plataforma";
  if (sessao.trocaObrigatoria) return "/painel/trocar-senha";
  return "/painel";
}

/**
 * Endereço para voltar depois do login (ex.: o QR "Escanear com o celular" abre um produto).
 * DECISÃO: só aceita a própria página /painel com parâmetros, e só para quem cai no painel;
 * qualquer outro valor (outro caminho, outro domínio, "//", barra invertida) volta ao destino
 * normal, para o login não virar redirecionamento aberto.
 */
export function voltaSegura(volta: unknown, destino: string): string {
  if (destino !== "/painel" || typeof volta !== "string" || !volta.startsWith("/painel?") || /[\\\s]/.test(volta)) return destino;
  const base = "http://painel.invalid";
  const url = new URL(volta, base);
  return url.origin === base && url.pathname === "/painel" ? url.pathname + url.search : destino;
}
