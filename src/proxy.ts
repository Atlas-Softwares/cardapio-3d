import { NextResponse, type NextRequest } from "next/server";
import { respostaProdutoInexistente } from "@/features/cardapio/proxy/produto-inexistente";
import { COOKIE_SESSAO, lerSessaoPorToken } from "@/server/auth/sessao";

/** Diz se o caminho é do painel (protegido por sessão). */
function ehRotaDoPainel(caminho: string): boolean {
  return caminho === "/painel" || caminho.startsWith("/painel/");
}

/** Exige sessão vigente no banco e mantém a entrada pública. */
async function protegerPainel(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  if (caminho === "/painel/entrar" || caminho === "/painel/entrar/") return NextResponse.next();
  const usuario = await lerSessaoPorToken(request.cookies.get(COOKIE_SESSAO)?.value);
  return usuario ? NextResponse.next() : NextResponse.redirect(new URL("/painel/entrar", request.url));
}

/**
 * Painel: exige sessão. Cardápio (/<restaurante>/<produto>): produto inexistente
 * responde 404 de verdade antes de renderizar (ver produto-inexistente.ts).
 * Qualquer outra rota que o matcher pegue segue normalmente.
 */
export async function proxy(request: NextRequest) {
  if (ehRotaDoPainel(request.nextUrl.pathname)) return protegerPainel(request);
  return (await respostaProdutoInexistente(request)) ?? NextResponse.next();
}

// "/:restaurante/:produto" pega só caminhos de dois segmentos; rotas do sistema e
// arquivos são filtrados em extrairRotaProduto (SLUGS_RESERVADOS e formato de slug).
export const config = { matcher: ["/painel/:path*", "/:restaurante/:produto"] };
