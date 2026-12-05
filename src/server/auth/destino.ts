import type { lerSessao } from "./sessao";

/** Resolve a área liberada para as credenciais atuais da sessão. */
export function destinoDaSessao(sessao: Awaited<ReturnType<typeof lerSessao>>) {
  if (!sessao) return "/painel/entrar";
  if (sessao.trocaObrigatoria) return "/painel/trocar-senha";
  return sessao.papel === "plataforma" ? "/plataforma" : "/painel";
}
