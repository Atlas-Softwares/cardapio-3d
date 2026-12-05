"use client";

import { useState, type ComponentType } from "react";
import type { DadosPainel, UsuarioPainel } from "../models/painel";
import { sairDoPainel } from "../services/acoes-sessao";
import { PainelProvider, usePainel } from "../view-models/painel-store";
import { CategoriasView } from "./categorias-view";
import { IdentidadeView } from "./identidade-view";
import { ProdutosView, type PropsEditorModeloPainel } from "./produtos-view";
import { EditorModelo3D as EditorModelo3DPadrao } from "@/features/admin-modelo-3d/views/editor-modelo-3d";
import css from "./painel.module.css";

const secoes = ["Identidade", "Categorias", "Produtos"] as const;

/** Dados iniciais e pontos de composição da aplicação administrativa. */
type PropsPainel = {
  /** Identidade da conta autenticada no servidor. */
  usuario: UsuarioPainel;
  /** Dados iniciais do restaurante permitido. */
  base: DadosPainel;
  /** Editor do modelo 3D na seção de produtos (padrão: EditorModelo3D de admin-modelo-3d; os testes podem trocar). */
  EditorModelo3D?: ComponentType<PropsEditorModeloPainel>;
};

/** Monta o painel com o store de um único restaurante. */
export function PainelView({ usuario, base, EditorModelo3D = EditorModelo3DPadrao }: PropsPainel) {
  return <main className={css.page}>
    <PainelProvider usuario={usuario} base={base}>
      <ConteudoPainel EditorModelo3D={EditorModelo3D} />
    </PainelProvider>
  </main>;
}

/** Apresenta as seções administrativas e a identidade ativa. */
function ConteudoPainel({ EditorModelo3D }: { /** Editor da seção de produtos. */ EditorModelo3D?: PropsPainel["EditorModelo3D"] }) {
  const [secao, setSecao] = useState<(typeof secoes)[number]>("Identidade");
  const { dados, somenteNestaSessao } = usePainel();
  return <>
    <header className={css.header}><div className={`${css.frame} ${css.top}`}>
      <div><p className={css.subtitle}>Painel do restaurante</p><h1 className={css.title}>{dados.restaurante.nome}</h1></div>
      <form action={sairDoPainel}><button className={css.secondary}>Sair</button></form>
    </div></header>
    <div className={`${css.frame} ${css.workspace}`}>
      <nav className={css.nav} aria-label="Seções do painel">
        {secoes.map((item) => <button type="button" key={item} aria-pressed={item === secao}
          onClick={() => setSecao(item)}>{item}</button>)}
      </nav>
      <p className={css.help}>Edições deste painel ficam no navegador. Arquivos novos duram até fechar ou recarregar o painel.</p>
      {somenteNestaSessao && <p role="alert">O navegador bloqueou o armazenamento. Esta edição dura apenas nesta sessão.</p>}
      {secao === "Identidade" && <IdentidadeView />}
      {secao === "Categorias" && <CategoriasView />}
      {secao === "Produtos" && <ProdutosView EditorModelo3D={EditorModelo3D} />}
    </div>
  </>;
}
