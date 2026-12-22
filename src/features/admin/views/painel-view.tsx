"use client";

// Moldura do painel do restaurante (Figma 10:28): barra lateral com o nome do produto
// e do restaurante, as seções, os atalhos (cardápio público, QR das mesas) e "Sair";
// à direita, a seção aberta. Tema data-marca="painel".
import { Bell, ChartNoAxesColumn, Eye, LogOut, Palette, QrCode, Shapes, UtensilsCrossed, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type ComponentType } from "react";
import { ChamadosView } from "@/features/mesa-garcom/views/chamados-view";
import { useFilaChamados } from "@/features/mesa-garcom/view-models/use-fila-chamados";

import type { DadosPainel } from "../models/painel";
import { sairDoPainel } from "../services/acoes-sessao";
import { PainelProvider, usePainel } from "../view-models/painel-store";
import { useRascunhoProduto } from "../view-models/use-rascunho-produto";
import { CategoriasView } from "./categorias-view";
import { classesPainel, temaPainel } from "./classes-painel";
import { IdentidadeView } from "./identidade-view";
import { ProdutosView, type PropsEditorModeloPainel, type PropsTesteModeloPainel } from "./produtos-view";

/** Editor 3D carregado apenas quando o formulário chega à etapa correspondente. */
const EditorModelo3DPadrao = dynamic(() => import("@/features/admin-modelo-3d/views/editor-modelo-3d").then((m) => m.EditorModelo3D));
/** O teste no celular é solicitado apenas na última etapa. */
const TesteNoCelular = dynamic(() => import("@/features/admin-modelo-3d/views/teste-no-celular").then((m) => m.TesteNoCelular));
/** A seção de estatísticas é carregada quando selecionada. */
const EstatisticasView = dynamic(() => import("@/features/estatisticas/views/estatisticas-view").then((m) => m.EstatisticasView));

/** Seções do painel, na ordem do Figma, com o ícone de cada uma. */
const secoes: { nome: Secao; Icone: LucideIcon }[] = [
  { nome: "Produtos", Icone: UtensilsCrossed },
  { nome: "Categorias", Icone: Shapes },
  { nome: "Aparência do cardápio", Icone: Palette },
  { nome: "Estatísticas", Icone: ChartNoAxesColumn },
];

/** Nome de uma seção do painel. */
type Secao = "Produtos" | "Categorias" | "Aparência do cardápio" | "Estatísticas" | "Chamados";

/** Classe dos itens da barra lateral (seções e atalhos). */
const itemLateral =
  "relative flex min-h-toque shrink-0 cursor-pointer whitespace-nowrap lg:w-full lg:whitespace-normal items-center gap-3 rounded-controle px-3 text-left font-medium text-marca-texto-suave hover:bg-marca-superficie-2 aria-pressed:bg-marca-superficie-2 aria-pressed:font-semibold aria-pressed:text-marca-texto";

/** Dados iniciais e pontos de composição da aplicação administrativa. */
type PropsPainel = {
  /** Envia arquivos direto ao Vercel Blob (produção). */
  envioDireto?: boolean;
  /** Restaurantes autorizados na sessão. */
  restaurantes?: { slug: string; nome: string }[];
  /** Dados iniciais do restaurante permitido. */
  base: DadosPainel;
  /** Editor do modelo 3D na seção de produtos (padrão: EditorModelo3D de admin-modelo-3d; os testes podem trocar). */
  EditorModelo3D?: ComponentType<PropsEditorModeloPainel>;
  /** Etapa 4, teste no celular (padrão: TesteNoCelular de admin-modelo-3d). */
  TesteModelo3D?: ComponentType<PropsTesteModeloPainel>;
  /** Slug do produto a abrir direto na etapa do modelo 3D (?produto= na URL). */
  produtoInicial?: string;
};

/** Monta o painel com o store de um único restaurante. */
export function PainelView({ base, restaurantes, envioDireto, EditorModelo3D = EditorModelo3DPadrao, TesteModelo3D = TesteNoCelular, produtoInicial }: PropsPainel) {
  return <main {...temaPainel} className={classesPainel.pagina}>
    <PainelProvider base={base} envioDireto={envioDireto}>
      <ConteudoPainel restaurantes={restaurantes} EditorModelo3D={EditorModelo3D} TesteModelo3D={TesteModelo3D} produtoInicial={produtoInicial} />
    </PainelProvider>
  </main>;
}

/**
 * Apresenta a barra lateral e a seção aberta.
 * DECISÃO: "Produtos" abre primeiro (é o trabalho do dia a dia, como no Figma);
 * "Identidade" passou a se chamar "Aparência do cardápio", nome que o dono entende.
 */
function ConteudoPainel({ EditorModelo3D, TesteModelo3D, restaurantes, produtoInicial }: Omit<PropsPainel, "base">) {
  const [secao, setSecao] = useState<Secao>("Produtos");
  const rascunho = useRascunhoProduto();
  const { dados } = usePainel();
  const fila = useFilaChamados(dados.restaurante.slug);
  const totalChamados = fila.snapshot?.dados.chamados.length ?? 0;
  const slug = encodeURIComponent(dados.restaurante.slug);
  return <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] lg:grid-cols-[15.5rem_minmax(0,1fr)]">
    <aside className="flex flex-col gap-3 border-b border-marca-borda bg-marca-superficie p-4 lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-6">
      <div className="flex items-start justify-between gap-3 lg:px-3">
        <div>
          <p className="text-lg font-bold">Cardápio 3D</p>
          <h1 className="text-sm text-marca-texto-suave wrap-anywhere">{dados.restaurante.nome}</h1>
        </div>
        <form action={sairDoPainel} onSubmit={rascunho.protegerSaida} className="lg:hidden">
          <button className={`${itemLateral} font-semibold text-marca-texto`}>
            <LogOut aria-hidden="true" className="size-5 text-marca-foco" />Sair
          </button>
        </form>
      </div>
      {restaurantes && restaurantes.length > 1 && <nav className="-mx-4 flex shrink-0 gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:px-1" aria-label="Restaurantes administrados">
        {restaurantes.map(({ slug: outro, nome }) =>
          <Link key={outro} href={`/painel?restaurante=${encodeURIComponent(outro)}`} prefetch={false}
            onNavigate={outro === dados.restaurante.slug ? undefined : rascunho.protegerSaida}
            className={`${itemLateral} text-sm aria-[current=page]:bg-marca-superficie-2 aria-[current=page]:text-marca-texto`}
            aria-current={outro === dados.restaurante.slug ? "page" : undefined}>{nome}</Link>)}
      </nav>}
      <nav className="-mx-4 flex shrink-0 gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:px-1" aria-label="Seções do painel">
        {secoes.map(({ nome, Icone }) => <button type="button" key={nome} aria-pressed={nome === secao}
          className={itemLateral} onClick={() => setSecao(nome)}>
          <Icone aria-hidden="true" className="size-5" />{nome}
        </button>)}
        <button type="button" aria-pressed={secao === "Chamados"} className={itemLateral} onClick={() => setSecao("Chamados")}
          aria-label={totalChamados > 0 ? `Chamados, ${totalChamados} ${totalChamados === 1 ? "aberto" : "abertos"}` : undefined}>
          <Bell aria-hidden="true" className="size-5" />Chamados
          {totalChamados > 0 && <span aria-hidden="true" className="rounded-full bg-status-info-fundo px-2 text-sm text-status-info-texto">{totalChamados}</span>}
        </button>
        {/* Avisa a chegada de chamados mesmo com outra seção aberta. */}
        <p role="status" className="sr-only">{fila.anuncio}</p>
        <Link href={`/${slug}`} target="_blank" prefetch={false} className={itemLateral}>
          <Eye aria-hidden="true" className="size-5" />Ver cardápio público<span className="sr-only"> (abre em nova aba)</span>
        </Link>
        <Link href={`/painel/qr-mesas?restaurante=${slug}`} prefetch={false} onNavigate={rascunho.protegerSaida} className={itemLateral}>
          <QrCode aria-hidden="true" className="size-5" />QR das mesas
        </Link>
      </nav>
      <form action={sairDoPainel} onSubmit={rascunho.protegerSaida} className="mt-auto hidden lg:block">
        <button className={`${itemLateral} font-semibold text-marca-texto`}>
          <LogOut aria-hidden="true" className="size-5 text-marca-foco" />Sair
        </button>
      </form>
    </aside>
    <div className="min-w-0 px-4 py-6 sm:px-8 lg:px-12 lg:py-10">
      <div className="mx-auto max-w-5xl">
        {secao === "Aparência do cardápio" && <IdentidadeView />}
        {secao === "Categorias" && <CategoriasView />}
        {secao === "Estatísticas" && <EstatisticasView restaurante={dados.restaurante.slug} />}
        {secao === "Chamados" && (fila.snapshot
          ? <ChamadosView key={dados.restaurante.slug} slug={dados.restaurante.slug}
            configuracao={fila.snapshot.dados.configuracao} chamados={fila.snapshot.dados.chamados} agora={fila.snapshot.agora}
            falhou={fila.falhou} recarregar={fila.recarregar} />
          : <p role={fila.falhou ? "alert" : "status"}>{fila.falhou ? "Não foi possível carregar os chamados. Tentando novamente." : "Carregando chamados…"}</p>)}
        <div hidden={secao !== "Produtos"}>
          <ProdutosView EditorModelo3D={EditorModelo3D} TesteModelo3D={TesteModelo3D} rascunho={rascunho} produtoInicial={produtoInicial} />
        </div>
      </div>
    </div>
  </div>;
}
