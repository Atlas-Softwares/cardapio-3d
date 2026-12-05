import "server-only";

import { and, eq } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { sessoes, usuarios } from "../db/schema";
import { criarSessao, lerSessao, senhaTemporariaVigente } from "./sessao";
import { gerarHashSenha, verificarSenha } from "./senha";

/** Substitui a credencial provisória e revoga todas as sessões emitidas antes da troca. */
export async function substituirSenhaTemporaria(senha: string, confirmacao: string) {
  const sessao = await lerSessao(true);
  if (sessao?.papel !== "restaurante" || !sessao.trocaObrigatoria) {
    throw new Error("Acesse com a senha temporária antes de continuar.");
  }
  if (senha.length < 12 || senha.length > 128) throw new Error("Use de 12 a 128 caracteres na nova senha.");
  if (senha !== confirmacao) throw new Error("As senhas precisam ser iguais.");
  const banco = await obterBanco();
  const [conta] = await banco.select({ senhaHash: usuarios.senhaHash }).from(usuarios)
    .where(and(eq(usuarios.id, sessao.usuarioId), eq(usuarios.trocaObrigatoria, true)));
  if (!conta) throw new Error("A senha temporária já foi substituída. Entre novamente.");
  // Confere se a sessão ainda estava vigente quando lemos o hash que protege a atualização.
  const sessaoVigente = await lerSessao(true);
  if (sessaoVigente?.usuarioId !== sessao.usuarioId || !sessaoVigente.trocaObrigatoria) {
    throw new Error("Acesse com a senha temporária antes de continuar.");
  }
  if (await verificarSenha(senha, conta.senhaHash)) throw new Error("Escolha uma senha diferente da temporária.");
  const senhaHash = await gerarHashSenha(senha);
  await banco.transaction(async (tx) => {
    const [alterada] = await tx.update(usuarios).set({ senhaHash, trocaObrigatoria: false, senhaTemporariaExpiraEm: null })
      .where(and(eq(usuarios.id, sessao.usuarioId), eq(usuarios.trocaObrigatoria, true),
        eq(usuarios.senhaHash, conta.senhaHash), senhaTemporariaVigente()))
      .returning();
    if (!alterada) throw new Error("A senha temporária expirou ou já foi substituída. Entre novamente.");
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, sessao.usuarioId));
  });
  await criarSessao(sessao.usuarioId);
}
