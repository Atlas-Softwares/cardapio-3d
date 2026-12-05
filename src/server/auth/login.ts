"use server";

import "server-only";
import { eq } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { usuarios } from "../db/schema";
import { verificarSenha } from "./senha";
import { criarSessao, encerrarSessao } from "./sessao";

// DECISÃO: cinco tentativas por e-mail, em janelas de 15 minutos por processo.
const janelaMs = 15 * 60 * 1000;
const tentativas = new Map<string, { total: number; ate: number }>();
const hashAlternativo = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

/** Autentica por e-mail e cria sessão com limite de tentativas por conta. */
export async function entrar(email: string, senha: string) {
  if (typeof email !== "string" || typeof senha !== "string" || email.length > 254 || senha.length > 1024) {
    throw new Error("Credenciais inválidas.");
  }
  const chave = email.trim().toLowerCase();
  const agora = Date.now();
  for (const [conta, registro] of tentativas) {
    if (registro.ate <= agora) tentativas.delete(conta);
  }
  const registro = tentativas.get(chave) ?? { total: 0, ate: agora + janelaMs };
  if (registro.total >= 5 || tentativas.size >= 10_000 && !tentativas.has(chave)) {
    throw new Error("Limite de tentativas atingido. Tente novamente mais tarde.");
  }
  registro.total++;
  tentativas.set(chave, registro);

  const [usuario] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, chave));
  const corresponde = await verificarSenha(senha, usuario?.senhaHash ?? hashAlternativo);
  if (!corresponde || !usuario) throw new Error("Credenciais inválidas.");
  await criarSessao(usuario.id);
  tentativas.delete(chave);
}

/** Encerra a sessão pela ação de logout do painel. */
export async function sair() {
  await encerrarSessao();
}
