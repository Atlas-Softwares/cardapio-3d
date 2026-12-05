"use client";

import { useState, type ComponentType } from "react";
import Link from "next/link";
import type { DadosPainel } from "../models/painel";
import { sairDoPainel } from "../services/acoes-sessao";
import { PainelProvider, usePainel } from "../view-models/painel-store";
import { CategoriasView } from "./categorias-view";
import { IdentidadeView } from "./identidade-view";
import { ProdutosView, type PropsEditorModeloPainel } from "./produtos-view";
import { EditorModelo3D as EditorModelo3DPadrao } from "@/features/admin-modelo-3d/views/editor-modelo-3d";
import { classesPainel } from "./classes-painel";

const secoes = ["Identidade", "Categorias", "Produtos"] as const;

/** Dados iniciais e pontos de composição da aplicação administrativa. */
type PropsPainel = {
  /** Restaurantes autorizados na sessão. */
  restaurantes?: { slug: string; nome: string }[];
  /** Dados iniciais do restaurante permitido. */
  base: DadosPainel;
  /** Editor do modelo 3D na seção de produtos (padrão: EditorModelo3D de admin-modelo-3d; os testes podem trocar). */
  EditorModelo3D?: ComponentType<PropsEditorModeloPainel>;
};

/** Monta o painel com o store de um único restaurante. */
export function PainelView({ base, restaurantes, EditorModelo3D = EditorModelo3DPadrao }: PropsPainel) {
  return <main className={classesPainel.pagina}>
    <PainelProvider base={base}>
      <ConteudoPainel restaurantes={restaurantes} EditorModelo3D={EditorModelo3D} />
    </PainelProvider>
  </main>;
}

/** Apresenta as seções administrativas e a identidade ativa. */
function ConteudoPainel({ EditorModelo3D, restaurantes }: Omit<PropsPainel, "base">) {
  const [secao, setSecao] = useState<(typeof secoes)[number]>("Identidade");
  const { dados } = usePainel();
  return <>
    <header className={classesPainel.cabecalho}><div className={`${classesPainel.largura} ${classesPainel.topo}`}>
      <div><p className="mb-1 text-sm text-white/90">Painel do restaurante</p><h1 className={classesPainel.titulo}>{dados.restaurante.nome}</h1></div>
      <div className={classesPainel.acoes}>
        <Link href={`/painel/qr-mesas?restaurante=${encodeURIComponent(dados.restaurante.slug)}`} prefetch={false}
          className={classesPainel.secundario}>QR das mesas</Link>
        <form action={sairDoPainel}><button className={classesPainel.secundario}>Sair</button></form>
      </div>
    </div></header>
    <div className={`${classesPainel.largura} py-4 sm:py-8 lg:py-11`}>
      {restaurantes && restaurantes.length > 1 && <nav className={classesPainel.acoes} aria-label="Restaurantes administrados">
        {restaurantes.map(({ slug, nome }) =>
          <Link key={slug} href={`/painel?restaurante=${encodeURIComponent(slug)}`} prefetch={false}
            className={classesPainel.secundario} aria-current={slug === dados.restaurante.slug ? "page" : undefined}>{nome}</Link>)}
      </nav>}
      <nav className="mb-5 flex flex-wrap gap-2 border-b border-marca-texto/20" aria-label="Seções do painel">
        {secoes.map((item) => <button type="button" key={item} aria-pressed={item === secao}
          className="min-h-11 min-w-11 cursor-pointer border-b-[3px] border-transparent px-3 font-semibold aria-pressed:border-marca-primaria aria-pressed:text-marca-primaria"
          onClick={() => setSecao(item)}>{item}</button>)}
      </nav>
      {secao === "Identidade" && <IdentidadeView />}
      {secao === "Categorias" && <CategoriasView />}
      {secao === "Produtos" && <ProdutosView EditorModelo3D={EditorModelo3D} />}
    </div>
  </>;
}
