"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { autenticar, COOKIE_PAINEL, criarSessao, DURACAO_SESSAO } from "./autenticacao";

/** Autentica o formulário, grava a sessão HTTP-only e abre o painel. */
export async function entrarNoPainel(_estado: string, formulario: FormData): Promise<string> {
  const usuario = autenticar(String(formulario.get("email") ?? ""), String(formulario.get("senha") ?? ""));
  if (!usuario) return "E-mail ou senha inválidos.";
  const sessao = criarSessao(usuario);
  if (!sessao) return "A sessão do painel precisa ser configurada.";
  (await cookies()).set(COOKIE_PAINEL, sessao, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/painel", maxAge: DURACAO_SESSAO,
  });
  redirect("/painel");
}

/** Expira o cookie no mesmo caminho em que foi criado. */
export async function sairDoPainel() {
  (await cookies()).set(COOKIE_PAINEL, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/painel", maxAge: 0,
  });
  redirect("/painel/entrar");
}
