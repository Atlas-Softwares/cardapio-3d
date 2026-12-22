import { NextResponse, type NextRequest } from "next/server";
import { respostaProdutoInexistente } from "@/features/cardapio/proxy/produto-inexistente";
import { COOKIE_SESSAO, lerSessaoPorToken } from "@/server/auth/sessao";
import { destinoDaSessao } from "@/server/auth/destino";

/** Diz se o caminho é de uma área com sessão (painel do restaurante ou plataforma). */
function ehAreaProtegida(caminho: string): boolean {
  return ["/painel", "/plataforma"].some((area) => caminho === area || caminho.startsWith(`${area}/`));
}

/** Diz se a sessão (pelo destino dela) pode abrir o caminho pedido. */
function podeAcessar(destino: string, caminho: string): boolean {
  // Senha temporária: só a troca de senha fica liberada até o usuário criar a dele.
  if (destino === "/painel/trocar-senha") return caminho === destino;
  if (destino === "/plataforma") return caminho === destino || caminho.startsWith("/plataforma/");
  return destino === "/painel" && caminho !== "/painel/trocar-senha" &&
    (caminho === destino || caminho.startsWith("/painel/"));
}

/** Exige sessão vigente no banco, manda cada papel para a sua área e mantém a entrada pública. */
async function protegerArea(request: NextRequest) {
  const caminho = request.nextUrl.pathname.replace(/\/$/, "");
  if (caminho === "/painel/entrar") return NextResponse.next();
  const destino = destinoDaSessao(await lerSessaoPorToken(request.cookies.get(COOKIE_SESSAO)?.value));
  if (podeAcessar(destino, caminho)) return NextResponse.next();
  const alvo = new URL(destino, request.url);
  // Sem sessão no /painel com parâmetros (QR do produto): o login devolve para o mesmo endereço.
  if (destino === "/painel/entrar" && caminho === "/painel" && request.nextUrl.search) {
    alvo.searchParams.set("volta", caminho + request.nextUrl.search);
  }
  return NextResponse.redirect(alvo);
}

/**
 * Painel e plataforma: exigem sessão do papel certo. Cardápio (/<restaurante>/<produto>):
 * produto inexistente responde 404 de verdade antes de renderizar (ver produto-inexistente.ts).
 * Qualquer outra rota que o matcher pegue segue normalmente.
 */
export async function proxy(request: NextRequest) {
  if (ehAreaProtegida(request.nextUrl.pathname)) return protegerArea(request);
  return (await respostaProdutoInexistente(request)) ?? NextResponse.next();
}

// "/:restaurante/:produto" pega só caminhos de dois segmentos; rotas do sistema e
// arquivos são filtrados em extrairRotaProduto (SLUGS_RESERVADOS e formato de slug).
export const config = { matcher: ["/painel/:path*", "/plataforma/:path*", "/:restaurante/:produto"] };
