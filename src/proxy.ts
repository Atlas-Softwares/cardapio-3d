import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_PAINEL, lerSessao } from "@/features/admin/services/autenticacao";

/** Exige uma sessão assinada nas rotas do painel e mantém a entrada pública. */
export function proxy(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  if (caminho === "/painel/entrar" || caminho === "/painel/entrar/") return NextResponse.next();
  const usuario = lerSessao(request.cookies.get(COOKIE_PAINEL)?.value);
  return usuario ? NextResponse.next() : NextResponse.redirect(new URL("/painel/entrar", request.url));
}

export const config = { matcher: "/painel/:path*" };
