"use client";

import { useActionState } from "react";
import { sairDoPainel } from "../services/acoes-sessao";
import { trocarSenhaTemporaria } from "../services/acoes-senha-temporaria";
import { classesPainel as css } from "./classes-painel";

/** Solicita uma senha definitiva antes de liberar a administração. */
export function TrocarSenhaView() {
  const [erro, acao, pendente] = useActionState(trocarSenhaTemporaria, "");
  return <main className={css.pagina}>
    <div className="mx-auto max-w-xl p-4 sm:p-8">
      <section aria-labelledby="troca-senha-titulo" className={css.secao}>
        <h1 id="troca-senha-titulo" className={css.subtitulo}>Crie sua senha</h1>
        <p className="mb-4">Use de 12 a 128 caracteres. A senha temporária deixa de funcionar depois da troca.</p>
        <form action={acao} className={css.formulario}>
          <label className={css.rotulo}>Nova senha
            <input className={css.campo} type="password" name="senha" required minLength={12} maxLength={128} autoComplete="new-password" />
          </label>
          <label className={css.rotulo}>Confirme a nova senha
            <input className={css.campo} type="password" name="confirmacao" required minLength={12} maxLength={128} autoComplete="new-password" />
          </label>
          <button className={css.botao} disabled={pendente}>{pendente ? "Salvando…" : "Salvar senha"}</button>
          {erro && <p role="alert" className={css.erro}>{erro}</p>}
        </form>
        <form action={sairDoPainel} className="mt-4"><button className={css.secundario}>Sair</button></form>
      </section>
    </div>
  </main>;
}
