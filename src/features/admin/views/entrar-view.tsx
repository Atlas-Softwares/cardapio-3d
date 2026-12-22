"use client";

// Entrada do painel (Figma 10:2): cartão centrado com a marca no topo, e-mail preservado
// quando a senha está errada (auditoria A1) e a saída para quem esqueceu a senha.
import { useActionState, useState, useSyncExternalStore } from "react";

import { entrarNoPainel } from "../services/acoes-sessao";
import { useLimparDadosLocaisAntigos } from "../view-models/painel-store";
import { classesPainel, temaPainel } from "./classes-painel";

/** Não há o que assinar: o endereço não muda enquanto a tela de entrada está aberta. */
const semAssinatura = () => () => {};

/** Lê ?volta= do endereço (só no navegador; a página é pré-renderizada sem ele). */
function lerVolta() {
  return new URLSearchParams(window.location.search).get("volta") ?? "";
}

/** Mostra o acesso ao painel e informa erros devolvidos pela autenticação. */
export function EntrarView() {
  const [erro, acao, pendente] = useActionState(entrarNoPainel, "");
  // Campo controlado: o React limpa os campos não controlados depois da ação, e o
  // e-mail digitado precisa continuar lá quando a senha estiver errada.
  const [email, setEmail] = useState("");
  const credenciaisInvalidas = erro === "E-mail ou senha inválidos.";
  // Para onde voltar depois de entrar; a ação no servidor só aceita /painel?… (voltaSegura).
  const volta = useSyncExternalStore(semAssinatura, lerVolta, () => "");
  useLimparDadosLocaisAntigos();
  return <main {...temaPainel} className={`${classesPainel.pagina} grid place-items-center p-4 sm:p-8`}>
    {/* Sem classesPainel.secao: o padding dele brigaria com a faixa da marca, que vai de borda a borda. */}
    <section className="w-full max-w-md min-w-0 overflow-hidden rounded-cartao border border-marca-borda bg-marca-superficie shadow-cartao" aria-labelledby="entrar-titulo">
      {/* Faixa da marca: o vermelho do Cardápio 3D com o nome no letreiro (texto branco, 5,4:1). */}
      <p translate="no" className="bg-cardapio3d-vermelho px-6 py-4 font-letreiro text-2xl leading-7 text-white sm:px-10">Cardápio 3D</p>
      <div className="p-6 sm:p-10">
      <h1 id="entrar-titulo" className="font-letreiro text-4xl leading-tight">Entrar no painel</h1>
      <p className="mt-3 mb-6 text-marca-texto-suave">Cadastre pratos, fotos e modelos 3D do seu cardápio.</p>
      <form action={acao} className={classesPainel.formulario}>
        {volta && <input type="hidden" name="volta" value={volta} />}
        <label className={classesPainel.rotulo}>E-mail<input className={classesPainel.campo} name="email" type="email" autoComplete="username" spellCheck={false}
          required value={email} aria-invalid={credenciaisInvalidas || undefined}
          aria-describedby={credenciaisInvalidas ? "email-ajuda entrar-erro" : "email-ajuda"}
          onChange={(evento) => setEmail(evento.target.value)} /></label>
        <p id="email-ajuda" className="-mt-2 text-xs text-marca-texto-suave">Use o e-mail cadastrado pelo suporte.</p>
        <label className={classesPainel.rotulo}>Senha<input className={classesPainel.campo} name="senha" type="password" autoComplete="current-password" required
          aria-invalid={credenciaisInvalidas || undefined} aria-describedby={credenciaisInvalidas ? "entrar-erro" : undefined} /></label>
        <p id="entrar-erro" role="alert" className={erro ? classesPainel.erro : "sr-only"}>{erro}</p>
        <p role="status" className="sr-only">{pendente ? "Entrando…" : ""}</p>
        <button className={`${classesPainel.botao} mt-2 w-full justify-self-stretch`} disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
      </form>
      <p className="mt-6 text-sm text-marca-texto-suave">Esqueceu a senha? Fale com o suporte do Cardápio 3D.</p>
      </div>
    </section>
  </main>;
}
