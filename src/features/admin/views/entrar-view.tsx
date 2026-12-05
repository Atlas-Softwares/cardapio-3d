"use client";

import { useActionState } from "react";
import { entrarNoPainel } from "../services/acoes-sessao";
import css from "./painel.module.css";

/** Mostra o acesso ao painel e informa erros devolvidos pela autenticação. */
export function EntrarView() {
  const [erro, acao, pendente] = useActionState(entrarNoPainel, "");
  return <main className={css.page}>
    <header className={css.header}><div className={`${css.frame} ${css.top}`}>
      <p className={css.title}>Painel do restaurante</p>
    </div></header>
    <div className={css.login}>
      <section className={css.section} aria-labelledby="entrar-titulo">
        <h1 id="entrar-titulo" className={css.heading}>Entrar no painel</h1>
        <form action={acao} className={css.fields}>
          <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
          <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
          <button className={css.button} disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
          {erro && <p role="alert" className={css.error}>{erro}</p>}
        </form>
      </section>
    </div>
  </main>;
}
