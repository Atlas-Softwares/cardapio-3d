"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck, Clock } from "lucide-react";
import { useActionState, useId, useRef, useState } from "react";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import { sairDoPainel } from "@/features/admin/services/acoes-sessao";
import { classesPainel as css, temaPainel } from "@/features/admin/views/classes-painel";
import { CAMPOS_TEMA, type EstadoFormulario, type RestaurantePlataforma } from "../models/plataforma";
import { alterarPublicacao, criarRestaurante } from "../services/acoes-plataforma";
import { useConvite } from "../view-models/use-convite";

/** Tela de operação da plataforma com cadastro e gestão das marcas do cardápio. */
export function PlataformaView({ restaurantes }: { /** Linhas autorizadas da plataforma. */ restaurantes: RestaurantePlataforma[] }) {
  return <main {...temaPainel} className={css.pagina}>
    <header className={css.cabecalho}>
      <div className={`${css.largura} ${css.topo}`}>
        <div>
          <p className="text-sm font-semibold text-marca-texto-suave">Cardápio 3D</p>
          <h1 className={css.titulo}>Plataforma</h1>
        </div>
        <form action={sairDoPainel}><button className={css.secundario}>Sair</button></form>
      </div>
    </header>
    <div className={`${css.largura} grid items-start gap-6 py-6 lg:grid-cols-[minmax(18rem,1fr)_minmax(0,2fr)] lg:py-10`}>
      <CadastroRestaurante />
      <section aria-labelledby="restaurantes-titulo" className={css.secao}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-marca-borda pb-3">
          <h2 id="restaurantes-titulo" className={`${css.subtitulo} mb-0`}>Restaurantes</h2>
          <p className={css.mensagem}>{restaurantes.length} {restaurantes.length === 1 ? "cadastro" : "cadastros"}</p>
        </div>
        {restaurantes.length ? <ul className="divide-y divide-marca-borda">
          {restaurantes.map((restaurante) => <RestauranteItem key={restaurante.id} restaurante={restaurante} />)}
        </ul> : <p className="py-4">Crie um restaurante para começar.</p>}
      </section>
    </div>
  </main>;
}

/** Mostra a mensagem relevante da ação em uma região de status. */
function Mensagem({ estado, idErro }: {
  /** Resultado da ação. */
  estado: EstadoFormulario;
  /** Identificador usado pelos campos descritos pelo erro. */
  idErro?: string;
}) {
  return <>
    <p id={idErro} role="alert" className={estado.erro ? css.erro : "sr-only"}>{estado.erro}</p>
    <p role="status" className={estado.sucesso ? css.mensagem : "sr-only"}>{estado.sucesso}</p>
  </>;
}

/** Formulário de criação com endereço público e quatro cores iniciais. */
function CadastroRestaurante() {
  const [estado, acao, pendente] = useActionState(criarRestaurante, {});
  const [nome, setNome] = useState("");
  const [slug, setSlug] = useState("");
  const erroNome = estado.erro?.startsWith("Informe um nome");
  const erroSlug = /^(Use até 80|Este endereço|Já existe um restaurante)/.test(estado.erro ?? "");
  const erroCores = estado.erro?.startsWith("Escolha uma cor");
  return <section className={css.secao} aria-labelledby="novo-restaurante-titulo">
    <h2 id="novo-restaurante-titulo" className={css.subtitulo}>Novo restaurante</h2>
    <form className={css.formulario} action={acao}>
      <label className={css.rotulo}>Nome
        <input className={css.campo} name="nome" required maxLength={100} value={nome}
          aria-invalid={erroNome || undefined} aria-describedby={erroNome ? "cadastro-erro" : undefined}
          onChange={({ target }) => setNome(target.value)} />
      </label>
      <label className={css.rotulo}>Endereço do cardápio
        <input className={css.campo} name="slug" required maxLength={80} spellCheck={false} autoCapitalize="none"
          aria-invalid={erroSlug || undefined} aria-describedby={erroSlug ? "cadastro-erro" : undefined}
          placeholder="exemplo-da-casa" value={slug} onChange={({ target }) => setSlug(target.value)} />
      </label>
      <fieldset aria-describedby={erroCores ? "cadastro-erro" : undefined}>
        <legend className="mb-2 text-sm font-medium">Cores iniciais</legend>
        <div className="grid grid-cols-2 gap-3">
          {CAMPOS_TEMA.map(([campo, rotulo]) => <label className={css.rotulo} key={campo}>{rotulo}
            <input className={`${css.campo} h-11 cursor-pointer p-1!`} type="color" name={campo} defaultValue={TEMA_PADRAO[campo]} />
          </label>)}
        </div>
      </fieldset>
      <button className={css.botao} disabled={pendente}>{pendente ? "Criando…" : "Criar restaurante"}</button>
      <Mensagem estado={estado} idErro="cadastro-erro" />
    </form>
  </section>;
}

/** Linha de restaurante com publicação e convite ao painel. */
function RestauranteItem({ restaurante }: { /** Marca exibida na linha. */ restaurante: RestaurantePlataforma }) {
  const [estado, acao, pendente] = useActionState(alterarPublicacao.bind(null, restaurante.id, !restaurante.publicado), {});
  const acaoPublicacao = restaurante.publicado ? "Despublicar cardápio" : "Publicar cardápio";
  const IconeSituacao = restaurante.publicado ? CircleCheck : Clock;
  return <li className="grid gap-3 py-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-semibold wrap-anywhere">{restaurante.nome}</h3>
        {restaurante.publicado ? <Link className="inline-flex min-h-toque items-center text-sm wrap-anywhere underline underline-offset-4"
          href={`/${restaurante.slug}`} aria-label={`Ver cardápio público de ${restaurante.nome} (/${restaurante.slug})`}>Ver cardápio público</Link> :
          <p className={`${css.mensagem} wrap-anywhere`}>/{restaurante.slug}</p>}
      </div>
      <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${restaurante.publicado
        ? "bg-status-sucesso-fundo text-status-sucesso-texto"
        : "bg-status-info-fundo text-status-info-texto"}`}>
        <IconeSituacao aria-hidden="true" className="size-4" />
        {restaurante.publicado ? "Publicado" : "Em preparação"}
      </p>
    </div>
    <form action={acao}>
      <button className={css.secundario} disabled={pendente} aria-label={`${acaoPublicacao} de ${restaurante.nome}`}>
        {acaoPublicacao}
      </button>
    </form>
    <Mensagem estado={estado} />
    <ConviteAdmin restauranteId={restaurante.id} restauranteNome={restaurante.nome} />
  </li>;
}

/** Exibe um formulário de convite e a credencial até ser dispensada. */
function ConviteAdmin({ restauranteId, restauranteNome }: {
  /** Identificador do restaurante alvo. */
  restauranteId: string;
  /** Nome que identifica o convite na lista. */
  restauranteNome: string;
}) {
  const { resultado, email, convidar, dispensar, pendente } = useConvite(restauranteId);
  const convite = resultado?.convite;
  const idErro = useId();
  const resumo = useRef<HTMLElement>(null);
  const erroEmail = /^(Informe um e-mail|Use um e-mail|Esse administrador)/.test(resultado?.erro ?? "");
  return <details className="group" onToggle={(evento) => { if (!evento.currentTarget.open) dispensar(); }}>
    <summary ref={resumo} aria-label={`Convidar administrador de ${restauranteNome}`}
      className="flex min-h-toque cursor-pointer items-center gap-1.5 font-semibold text-marca-texto underline decoration-marca-foco underline-offset-4">
      <ChevronRight aria-hidden="true" className="size-4 group-open:rotate-90" />
      Convidar administrador
    </summary>
    <form action={convidar} className={css.formulario}>
      <label className={css.rotulo}>E-mail do administrador
        <input className={css.campo} type="email" name="email" autoComplete="off" required maxLength={254} defaultValue={email}
          aria-invalid={erroEmail || undefined} aria-describedby={erroEmail ? idErro : undefined} />
      </label>
      <p className={css.mensagem}>Para gerar uma nova senha provisória, reenvie o convite para o mesmo e-mail.</p>
      <button className={css.botao} disabled={pendente}>{pendente ? "Enviando…" : "Enviar convite"}</button>
    </form>
    <Mensagem idErro={idErro} estado={{ erro: resultado?.erro, sucesso: convite ? `${convite.reemitido ? "Nova senha provisória gerada para" : "Acesso liberado para"} ${convite.email}.` : undefined }} />
    {convite && <div className="mt-3 grid gap-2 rounded-controle bg-status-info-fundo p-4 text-status-info-texto">
      {convite.senhaTemporaria && <>
        <p>Compartilhe por um canal seguro. A senha vale por 72 horas e deve ser trocada no primeiro acesso a <code>/painel/entrar</code>.</p>
        {/* A senha fica numa linha própria e quebra em qualquer caractere: em 320 px os
            32 caracteres ocupam duas linhas inteiras, sem empurrar o rótulo. */}
        <p className="grid gap-1">Senha temporária
          <code className="block rounded-controle bg-marca-superficie px-3 py-2 font-semibold break-all select-all text-marca-texto">{convite.senhaTemporaria}</code>
        </p>
      </>}
      <button type="button" className={css.secundario} onClick={() => {
        resumo.current?.focus();
        dispensar();
      }}>Fechar</button>
    </div>}
  </details>;
}
