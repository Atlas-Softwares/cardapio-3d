"use server";

import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { obterBanco } from "../db/cliente";
import { usuarios } from "../db/schema";
import { identificarIp, limparTentativasEmail, reservarTentativaLogin } from "./limite-login";
import { verificarSenha } from "./senha";
import { criarSessao, encerrarSessao } from "./sessao";

const hashAlternativo = `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`;

/** Autentica por e-mail e cria sessão com limites compartilhados por conta e IP. */
export async function entrar(email: string, senha: string) {
  if (typeof email !== "string" || typeof senha !== "string" || email.length > 254 || senha.length > 1024) {
    throw new Error("Credenciais inválidas.");
  }
  const chave = email.trim().toLowerCase();
  const reserva = await reservarTentativaLogin(chave, identificarIp(await headers()));

  const [usuario] = await (await obterBanco()).select().from(usuarios).where(eq(usuarios.email, chave));
  const corresponde = await verificarSenha(senha, usuario?.senhaHash ?? hashAlternativo);
  if (!corresponde || !usuario) throw new Error("Credenciais inválidas.");
  await criarSessao(usuario.id, usuario.senhaHash);
  await limparTentativasEmail(reserva);
}

/** Encerra a sessão pela ação de logout do painel. */
export async function sair() {
  await encerrarSessao();
}
