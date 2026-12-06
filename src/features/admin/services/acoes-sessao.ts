"use server";

import { redirect } from "next/navigation";
import { entrar, sair } from "@/server/auth/login";
import { lerSessao } from "@/server/auth/sessao";
import { destinoDaSessao, voltaSegura } from "@/server/auth/destino";

/** Autentica o usuário pelo banco e abre o painel. */
export async function entrarNoPainel(_estado: string, formulario: FormData): Promise<string> {
  try {
    await entrar(String(formulario.get("email") ?? ""), String(formulario.get("senha") ?? ""));
  } catch (erro) {
    if (erro instanceof Error && erro.message.startsWith("Limite de tentativas")) return erro.message;
    if (erro instanceof Error && erro.message === "Credenciais inválidas.") return "E-mail ou senha inválidos.";
    return "Não foi possível entrar agora. Tente novamente.";
  }
  redirect(voltaSegura(formulario.get("volta"), destinoDaSessao(await lerSessao(true))));
}

/** Revoga a sessão real no banco e retorna à entrada. */
export async function sairDoPainel() {
  await sair();
  redirect("/painel/entrar");
}
