"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  convidarAdminDaPlataforma, criarRestauranteDaPlataforma, publicarRestauranteDaPlataforma,
} from "@/server/repositorios/plataforma";
import type { EstadoFormulario } from "../models/plataforma";

/** Exibe mensagens de validação conhecidas e preserva detalhes internos do banco. */
function erroPublico(erro: unknown) {
  if (erro instanceof Error &&
      /^(Acesso à plataforma|Informe|Escolha|Use |Este endereço|Já existe|Restaurante indisponível|Esse administrador)/.test(erro.message)) {
    return erro.message;
  }
  return "Não foi possível concluir a operação. Tente novamente.";
}

/** Acrescenta um restaurante em preparação. */
export async function criarRestaurante(_estado: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  try {
    await criarRestauranteDaPlataforma(formulario);
    revalidatePath("/plataforma");
    return { sucesso: "Restaurante criado." };
  } catch (erro) {
    return { erro: erroPublico(erro) };
  }
}

/** Altera a publicação e atualiza a lista e as páginas do restaurante. */
export async function alterarPublicacao(id: string, publicado: boolean): Promise<EstadoFormulario> {
  if (typeof publicado !== "boolean") return { erro: "Estado de publicação inválido." };
  try {
    const slug = await publicarRestauranteDaPlataforma(id, publicado);
    updateTag("restaurantes");
    updateTag(`restaurante:${slug}`);
    revalidatePath("/plataforma");
    return { sucesso: publicado ? "Cardápio publicado." : "Cardápio despublicado." };
  } catch (erro) {
    return { erro: erroPublico(erro) };
  }
}

/** Devolve a senha provisória ao operador apenas na resposta de criação da conta. */
export async function convidarAdmin(id: string, formulario: FormData) {
  try {
    const convite = await convidarAdminDaPlataforma(id, String(formulario.get("email") ?? ""));
    return { convite };
  } catch (erro) {
    return { erro: erroPublico(erro) };
  }
}
