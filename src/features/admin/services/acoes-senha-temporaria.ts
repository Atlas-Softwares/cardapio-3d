"use server";

import { redirect } from "next/navigation";
import { substituirSenhaTemporaria } from "@/server/auth/senha-temporaria";

/** Conclui o primeiro acesso após substituir a senha temporária. */
export async function trocarSenhaTemporaria(_estado: string, dados: FormData): Promise<string> {
  try {
    await substituirSenhaTemporaria(String(dados.get("senha") ?? ""), String(dados.get("confirmacao") ?? ""));
  } catch (erro) {
    if (erro instanceof Error && /^(Acesse|Use de 12|As senhas|Escolha uma senha|A senha temporária)/.test(erro.message)) {
      return erro.message;
    }
    return "Não foi possível trocar a senha. Entre novamente e tente de novo.";
  }
  redirect("/painel");
}
