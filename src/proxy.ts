import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, lerSessaoPorToken } from "@/server/auth/sessao";

/** Exige sessão vigente no banco e mantém a entrada pública. */
export async function proxy(request: NextRequest) {
  const caminho = request.nextUrl.pathname;
  if (caminho === "/painel/entrar" || caminho === "/painel/entrar/") return NextResponse.next();
  const usuario = await lerSessaoPorToken(request.cookies.get(COOKIE_SESSAO)?.value);
  return usuario ? NextResponse.next() : NextResponse.redirect(new URL("/painel/entrar", request.url));
}

export const config = { matcher: "/painel/:path*" };
