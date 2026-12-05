"use client";

// Troca da senha temporária no primeiro acesso, no mesmo cartão da tela de entrar.
import { useActionState } from "react";

import { sairDoPainel } from "../services/acoes-sessao";
import { trocarSenhaTemporaria } from "../services/acoes-senha-temporaria";
import { classesPainel as css, temaPainel } from "./classes-painel";

/** Solicita uma senha definitiva antes de liberar a administração. */
export function TrocarSenhaView() {
  const [erro, acao, pendente] = useActionState(trocarSenhaTemporaria, "");
  const erroSenha = /^(Use de 12|Escolha uma senha)/.test(erro);
  const erroConfirmacao = erro.startsWith("As senhas");
  return <main {...temaPainel} className={`${css.pagina} grid place-items-center p-4 sm:p-8`}>
    <section aria-labelledby="troca-senha-titulo" className={`${css.secao} w-full max-w-md p-6 sm:p-10`}>
      <p className="mb-6 text-sm font-semibold text-marca-texto-suave">Cardápio 3D · Primeiro acesso</p>
      <h1 id="troca-senha-titulo" className="text-2xl leading-tight font-bold">Crie sua senha</h1>
      <p id="nova-senha-ajuda" className="mt-3 mb-6 text-marca-texto-suave">Use de 12 a 128 caracteres. A senha temporária deixa de funcionar depois da troca.</p>
      <form action={acao} className={css.formulario}>
        <label className={css.rotulo}>Nova senha
          <input className={css.campo} type="password" name="senha" required minLength={12} maxLength={128} autoComplete="new-password"
            aria-invalid={erroSenha || undefined} aria-describedby={erroSenha ? "nova-senha-ajuda troca-senha-erro" : "nova-senha-ajuda"} />
        </label>
        <label className={css.rotulo}>Confirme a nova senha
          <input className={css.campo} type="password" name="confirmacao" required minLength={12} maxLength={128} autoComplete="new-password"
            aria-invalid={erroConfirmacao || undefined} aria-describedby={erroConfirmacao ? "troca-senha-erro" : undefined} />
        </label>
        <p id="troca-senha-erro" role="alert" className={erro ? css.erro : "sr-only"}>{erro}</p>
        <p role="status" className="sr-only">{pendente ? "Salvando senha…" : ""}</p>
        <button className={`${css.botao} mt-2 w-full justify-self-stretch`} disabled={pendente}>{pendente ? "Salvando…" : "Salvar senha"}</button>
      </form>
      <form action={sairDoPainel} className="mt-4"><button className={`${css.secundario} w-full justify-self-stretch`}>Sair</button></form>
    </section>
  </main>;
}
