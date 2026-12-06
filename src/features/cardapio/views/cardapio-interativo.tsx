"use client";

// Parte interativa do cardápio: busca por nome, barra de chips (filtro "Em 3D" e
// categorias) presa no topo, as seções com os cards e o estado vazio da busca.
// Tudo no navegador, sem rede. Figma: telas "1 · Cardápio" e "8 · Busca sem resultado".
import { Search, X } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, type MouseEvent } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import { DIETAS } from "../models/alimentacao";

import { aplicarDisponibilidade, traduzirSecoes, type CardProdutoViewModel, type SecaoCardapioViewModel } from "../view-models/cardapio-view-model";
import { useHojeNoBrasil } from "../view-models/use-hoje-no-brasil";
import { useCategoriaAtiva } from "../view-models/use-categoria-ativa";
import { registrarAberturaDoProduto } from "../view-models/foco-navegacao";
import { useFiltroCardapio } from "../view-models/use-filtro-cardapio";
import { ancoraDoProduto, comFiltroDoCardapio } from "../view-models/navegacao-cardapio";
import { BuscaSemResultado } from "./busca-sem-resultado";
import { CardProduto } from "./card-produto";

/**
 * Quantos cards da primeira seção carregam a foto já (os que aparecem na
 * primeira tela do celular); os demais usam lazy loading.
 */
const CARDS_PRIORITARIOS = 2;

/**
 * Chip de 44 px (Figma: "Chip de categoria"). Padrão: superfície com borda;
 * ativo (filtro ligado ou categoria visível): cor do texto com letra na cor do fundo.
 */
const CLASSE_CHIP =
  "movimento-pressionar flex h-toque shrink-0 cursor-pointer items-center rounded-full border border-marca-borda bg-marca-superficie px-4 text-sm leading-5 font-medium whitespace-nowrap " +
  "aria-pressed:border-marca-texto aria-pressed:bg-marca-texto aria-pressed:text-marca-fundo " +
  "aria-[current=true]:border-marca-texto aria-[current=true]:bg-marca-texto aria-[current=true]:text-marca-fundo " +
  "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-marca-foco";

/** Props da lista interativa. */
type CardapioInterativoProps = {
  /** Todas as seções do restaurante, na ordem do cardápio. */
  secoes: SecaoCardapioViewModel[];
};

/** Busca, chips (filtro e categorias), seções filtradas e o estado vazio. */
export function CardapioInterativo({ secoes: secoesOriginais }: CardapioInterativoProps) {
  const { idioma, t } = useIdioma();
  const hoje = useHojeNoBrasil();
  // Nomes no idioma escolhido antes do filtro e dos Destaques: a busca compara com o que o cliente lê.
  const doDia = useMemo(() => aplicarDisponibilidade(traduzirSecoes(secoesOriginais, idioma), hoje), [secoesOriginais, idioma, hoje]);
  const { busca, setBusca, so3d, alternarSo3d, dietas, alternarDieta, limpar, secoes, total, filtrando } = useFiltroCardapio(doDia.secoes);
  // DECISÃO: com busca ou filtro ligados, a seção Destaques some e só ficam os resultados por categoria.
  const destaques = filtrando ? [] : doDia.destaques;
  const ativa = useCategoriaAtiva(secoes.map((secao) => secao.ancora));
  // Volta o foco ao campo depois de limpar, para o cliente continuar digitando.
  const campoRef = useRef<HTMLInputElement>(null);
  const categoriasRef = useRef<HTMLUListElement>(null);
  const indicadorRef = useRef<HTMLLIElement>(null);

  // A faixa desliza no mesmo trilho dos chips, sem alterar a âncora, a cor ou o foco.
  useLayoutEffect(() => {
    const lista = categoriasRef.current;
    const indicador = indicadorRef.current;
    if (!lista || !indicador) return;
    const chip = lista.querySelector<HTMLAnchorElement>('[aria-current="true"]');
    if (!chip) {
      indicador.hidden = true;
      return;
    }

    /** Posiciona a faixa sob a categoria atual quando o texto ou o trilho muda de tamanho. */
    function posicionar() {
      if (!chip || !indicador) return;
      indicador.style.translate = `${chip.offsetLeft}px`;
      indicador.style.width = `${chip.offsetWidth}px`;
      indicador.hidden = false;
    }

    posicionar();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(posicionar);
    observer.observe(lista);
    for (const item of lista.querySelectorAll("a")) observer.observe(item);
    return () => observer.disconnect();
  }, [ativa, secoes]);

  /** Volta ao cardápio completo e leva o foco ao campo de busca (o botão some; achado A3). */
  function verTudo() {
    limpar();
    campoRef.current?.focus();
  }

  /**
   * Guarda posição e foco do card antes de abrir o prato.
   * DECISÃO: aberto pela seção Destaques, a volta leva ao card do prato na categoria dele
   * (a âncora do produto é única na página).
   */
  function aoAbrir(produto: CardProdutoViewModel) {
    return (evento: MouseEvent<HTMLAnchorElement>) => registrarAberturaDoProduto(
      ancoraDoProduto(produto.href), evento.currentTarget.getBoundingClientRect().top,
    );
  }

  /** Apaga o texto da busca e devolve o foco ao campo. */
  function limparBusca() {
    setBusca("");
    campoRef.current?.focus();
  }

  return (
    <>
      <div role="search" className="px-4 pt-4">
        <label htmlFor="busca-cardapio" className="sr-only">
          {t.cardapio.buscar}
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-marca-texto-suave"
          />
          <input
            ref={campoRef}
            id="busca-cardapio"
            type="search"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder={t.cardapio.buscar}
            autoComplete="off"
            enterKeyHint="search"
            // 16 px evita o zoom automático do iPhone. No foco, a borda engrossa na cor
            // de foco da marca (≥ 3:1 sobre o fundo), como na tela 8 do Figma.
            className="h-12 w-full rounded-full border-[1.5px] border-marca-borda-campo bg-marca-superficie pr-12 pl-11 text-base leading-6 text-marca-texto outline-none placeholder:text-marca-texto-suave focus:border-2 focus:border-marca-foco [&::-webkit-search-cancel-button]:appearance-none"
          />
          {busca && (
            <button
              type="button"
              onClick={limparBusca}
              aria-label={t.cardapio.limparBusca}
              className="absolute top-1/2 right-0.5 flex size-toque -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-marca-texto-suave focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-marca-foco"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
      </div>

      {/* Anuncia o resultado da busca para leitores de tela. */}
      <p aria-live="polite" className="sr-only">
        {filtrando ? t.cardapio.encontrados(total) : ""}
      </p>

          {/* Barra presa logo abaixo do cabeçalho (que também fica fixo, com o QR).
              Os filtros ficam disponíveis mesmo quando a lista está vazia. */}
          <div data-testid="barra-categorias" className="sticky top-[var(--altura-cabecalho,0px)] z-10 mt-2 bg-marca-fundo">
            <div className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
              <button type="button" aria-pressed={so3d} onClick={alternarSo3d} className={CLASSE_CHIP}>
                {t.cardapio.em3d}
              </button>
              <div role="group" aria-label={t.cardapio.dietas} className="flex shrink-0 gap-2">
                {DIETAS.map((dieta) => (
                  <button key={dieta} type="button" aria-pressed={dietas.includes(dieta)}
                    onClick={() => alternarDieta(dieta)} className={CLASSE_CHIP}>
                    {t.dieta[dieta]}
                  </button>
                ))}
              </div>
              {secoes.length > 0 && <nav aria-label={t.cardapio.categorias} className="shrink-0">
                <ul ref={categoriasRef} className="relative flex gap-2">
                  {secoes.map((secao) => (
                    <li key={secao.slug}>
                      <a
                        href={`#${secao.ancora}`}
                        aria-current={ativa === secao.ancora ? "true" : undefined}
                        className={CLASSE_CHIP}
                      >
                        {secao.nome}
                      </a>
                    </li>
                  ))}
                  <li ref={indicadorRef} hidden aria-hidden="true"
                    className="indicador-categoria pointer-events-none absolute -bottom-1 left-0 h-0.5 rounded-full bg-marca-foco" />
                </ul>
              </nav>}
            </div>
          </div>

      {secoes.length === 0 ? (
        <BuscaSemResultado busca={busca.trim()} comDietas={dietas.length > 0} aoVerTudo={verTudo} />
      ) : (
          <div className="flex flex-col gap-4 px-4 pt-2">
            {destaques.length > 0 && (
              <section aria-labelledby="destaques-titulo">
                <h2 id="destaques-titulo" className="mb-4 text-lg leading-6 font-semibold tracking-[-0.2px]">
                  {t.cardapio.destaques}
                </h2>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {destaques.map((produto, indice) => (
                    <li key={produto.id}>
                      <CardProduto
                        produto={produto}
                        href={comFiltroDoCardapio(produto.href, busca, so3d, dietas)}
                        prioritario={indice < CARDS_PRIORITARIOS}
                        primeiraFoto={indice === 0}
                        aoAbrir={aoAbrir(produto)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {secoes.map((secao, indiceSecao) => (
              <section
                key={secao.slug}
                id={secao.ancora}
                aria-labelledby={`${secao.ancora}-titulo`}
                // Ao tocar no chip, o título para abaixo do cabeçalho e da barra.
                className="scroll-mt-[calc(var(--altura-cabecalho,0px)+4.5rem)]"
              >
                <h2 id={`${secao.ancora}-titulo`} className="mb-4 text-lg leading-6 font-semibold tracking-[-0.2px]">
                  {secao.nome}
                </h2>
                {/* grid-cols-1 = minmax(0, 1fr): sem ele a coluna implícita cresce até a
                    largura da descrição (truncate não quebra linha) e estoura a tela. */}
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {secao.produtos.map((produto, indiceProduto) => (
                    <li key={produto.id} id={ancoraDoProduto(produto.href)}
                      className="scroll-mt-[calc(var(--altura-cabecalho,0px)+4.5rem)]">
                      <CardProduto
                        produto={produto}
                        href={comFiltroDoCardapio(produto.href, busca, so3d, dietas)}
                        // Com Destaques no topo, as fotos prioritárias são as deles.
                        prioritario={destaques.length === 0 && indiceSecao === 0 && indiceProduto < CARDS_PRIORITARIOS}
                        primeiraFoto={destaques.length === 0 && indiceSecao === 0 && indiceProduto === 0}
                        aoAbrir={aoAbrir(produto)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
      )}
    </>
  );
}
