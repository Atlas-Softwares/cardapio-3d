"use client";

// Parte interativa do cardápio: busca por nome, filtro de 3D, navegação de
// categorias presa no topo e as seções com os cards. Tudo no navegador, sem rede.
import { Rotate3d, Search } from "lucide-react";

import type { SecaoCardapioViewModel } from "../view-models/cardapio-view-model";
import { useFiltroCardapio } from "../view-models/use-filtro-cardapio";
import { CardProduto } from "./card-produto";

/**
 * Quantos cards da primeira seção carregam a foto já (os que aparecem na
 * primeira tela do celular); os demais usam lazy loading.
 */
const CARDS_PRIORITARIOS = 2;

/** Props da lista interativa. */
type CardapioInterativoProps = {
  /** Todas as seções do restaurante, na ordem do cardápio. */
  secoes: SecaoCardapioViewModel[];
};

/** Busca, filtro, navegação por âncoras e seções filtradas. */
export function CardapioInterativo({ secoes: secoesOriginais }: CardapioInterativoProps) {
  const { busca, setBusca, so3d, alternarSo3d, limpar, secoes, total, filtrando } = useFiltroCardapio(secoesOriginais);

  return (
    <>
      <div role="search" className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <label htmlFor="busca-cardapio" className="sr-only">
          Buscar no cardápio pelo nome
        </label>
        <div className="relative min-w-48 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-marca-texto/60" />
          <input
            id="busca-cardapio"
            type="search"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder="Buscar pelo nome"
            autoComplete="off"
            // text-base (16 px) evita o zoom automático do iPhone ao focar o campo.
            className="min-h-11 w-full rounded-full border border-marca-texto/20 bg-transparent pr-4 pl-10 text-base placeholder:text-marca-texto/50 focus-visible:outline-2 focus-visible:outline-marca-primaria"
          />
        </div>
        <button
          type="button"
          aria-pressed={so3d}
          onClick={alternarSo3d}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-marca-texto/20 px-4 text-sm font-medium aria-pressed:border-transparent aria-pressed:bg-marca-secundaria aria-pressed:text-(--marca-sobre-secundaria)"
        >
          <Rotate3d aria-hidden="true" className="size-4" />
          Com visualização 3D
        </button>
      </div>

      {/* Anuncia o resultado da busca para leitores de tela. */}
      <p aria-live="polite" className="sr-only">
        {filtrando ? `${total} ${total === 1 ? "produto encontrado" : "produtos encontrados"}` : ""}
      </p>

      {secoes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <p className="text-marca-texto/70">Nenhum produto encontrado.</p>
          <button
            type="button"
            onClick={limpar}
            className="min-h-11 rounded-full border border-marca-texto/20 px-4 text-sm font-medium hover:bg-marca-texto/5"
          >
            Limpar busca e filtro
          </button>
        </div>
      ) : (
        <>
          {/* Navegação presa logo abaixo do cabeçalho (que também fica fixo, com o QR). */}
          <nav
            aria-label="Categorias"
            className="sticky top-[var(--altura-cabecalho,0px)] z-10 mt-3 border-b border-marca-texto/10 bg-marca-fundo/95 backdrop-blur"
          >
            <ul className="flex gap-2 overflow-x-auto px-4 py-2">
              {secoes.map((secao) => (
                <li key={secao.slug} className="shrink-0">
                  <a
                    href={`#${secao.ancora}`}
                    className="flex min-h-11 items-center rounded-full border border-marca-texto/15 px-4 text-sm font-medium hover:bg-marca-texto/5"
                  >
                    {secao.nome}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {secoes.map((secao, indiceSecao) => (
            <section
              key={secao.slug}
              id={secao.ancora}
              aria-labelledby={`${secao.ancora}-titulo`}
              className="scroll-mt-[calc(var(--altura-cabecalho,0px)+4.5rem)] px-4 pt-6"
            >
              <h2 id={`${secao.ancora}-titulo`} className="mb-3 text-xl font-semibold">
                {secao.nome}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {secao.produtos.map((produto, indiceProduto) => (
                  <li key={produto.id}>
                    <CardProduto
                      produto={produto}
                      prioritario={indiceSecao === 0 && indiceProduto < CARDS_PRIORITARIOS}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
