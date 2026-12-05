// Página do cardápio: navegação por categorias (âncoras) e seções com os cards.
import type { SecaoCardapioViewModel } from "../view-models/cardapio-view-model";
import { CardProduto } from "./card-produto";

/** Props da página do cardápio. */
type CardapioViewProps = {
  /** Nome do restaurante (título da página, para leitores de tela). */
  nomeRestaurante: string;
  /** Seções já montadas, na ordem do cardápio. */
  secoes: SecaoCardapioViewModel[];
};

/**
 * Lista do cardápio, pensada para o celular. A navegação usa âncoras simples
 * (sem JavaScript) e fica presa no topo ao rolar.
 */
export function CardapioView({ nomeRestaurante, secoes }: CardapioViewProps) {
  return (
    <main className="mx-auto max-w-3xl pb-10">
      <h1 className="sr-only">Cardápio — {nomeRestaurante}</h1>

      {secoes.length === 0 ? (
        <p className="px-4 py-10 text-center text-marca-texto/70">Cardápio em preparação. Volte em breve.</p>
      ) : (
        <>
          <nav
            aria-label="Categorias"
            className="sticky top-0 z-10 border-b border-marca-texto/10 bg-marca-fundo/95 backdrop-blur"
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

          {secoes.map((secao) => (
            <section key={secao.slug} id={secao.ancora} aria-labelledby={`${secao.ancora}-titulo`} className="scroll-mt-16 px-4 pt-6">
              <h2 id={`${secao.ancora}-titulo`} className="mb-3 text-xl font-semibold">
                {secao.nome}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {secao.produtos.map((produto) => (
                  <li key={produto.id}>
                    <CardProduto produto={produto} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
