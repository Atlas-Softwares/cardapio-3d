"use client";

import { useActionState, useState } from "react";
import { entrarNoPainel } from "../services/acoes-sessao";
import { useLimparDadosLocaisAntigos } from "../view-models/painel-store";
import { classesPainel } from "./classes-painel";

/** Mostra o acesso ao painel e informa erros devolvidos pela autenticação. */
export function EntrarView() {
  const [erro, acao, pendente] = useActionState(entrarNoPainel, "");
  const [email, setEmail] = useState("");
  useLimparDadosLocaisAntigos();
  return <main className={classesPainel.pagina}>
    <header className={classesPainel.cabecalho}><div className={`${classesPainel.largura} ${classesPainel.topo}`}>
      <p className={classesPainel.titulo}>Painel do restaurante</p>
    </div></header>
    <div className="mx-auto max-w-lg p-4 sm:p-8 lg:p-12">
      <section className={classesPainel.secao} aria-labelledby="entrar-titulo">
        <h1 id="entrar-titulo" className={classesPainel.subtitulo}>Entrar no painel</h1>
        <form action={acao} className={classesPainel.formulario}>
          <label className={classesPainel.rotulo}>E-mail<input className={classesPainel.campo} name="email" type="email" autoComplete="username"
            required value={email} onChange={(evento) => setEmail(evento.target.value)} /></label>
          <label className={classesPainel.rotulo}>Senha<input className={classesPainel.campo} name="senha" type="password" autoComplete="current-password" required /></label>
          <button className={classesPainel.botao} disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
          {erro && <p role="alert" className={classesPainel.erro}>{erro}</p>}
        </form>
      </section>
    </div>
  </main>;
}
