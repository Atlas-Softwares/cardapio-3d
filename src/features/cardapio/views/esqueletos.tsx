// Esqueletos mostrados enquanto o cardápio ou o produto carregam (loading.tsx).
// Ficam dentro do layout do restaurante: o cabeçalho com o QR continua visível.
import { ViewTransition } from "react";

/**
 * Bloco que pulsa no lugar de um conteúdo. Sem pulsar para quem pede menos
 * movimento (motion-safe), como pede docs/DESIGN.md (seção 8).
 */
function Bloco({ className }: { /** Tamanho e forma do bloco (classes Tailwind). */ className: string }) {
  return <div aria-hidden="true" className={`bg-marca-superficie-2 motion-safe:animate-pulse ${className}`} />;
}

/** Esqueleto da lista do cardápio: busca, chips e cards no tamanho do card real. */
export function EsqueletoCardapio() {
  const esqueleto = (
    <main aria-busy="true" className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-4 pb-10">
      <p className="sr-only" role="status">
        Carregando o cardápio…
      </p>
      <Bloco className="h-12 w-full rounded-full" />
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <Bloco key={i} className="h-toque w-24 rounded-full" />
        ))}
      </div>
      <Bloco className="h-6 w-32 rounded-controle" />
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            data-testid="esqueleto-card"
            className="flex min-h-30 overflow-hidden rounded-cartao border border-marca-borda bg-marca-superficie"
          >
            <Bloco className="w-28 shrink-0 self-stretch rounded-none" />
            <div className="flex flex-1 flex-col justify-center gap-2 p-3">
              <Bloco className="h-4 w-3/4 rounded-controle" />
              <Bloco className="h-3.5 w-1/2 rounded-controle" />
              <Bloco className="h-5 w-1/3 rounded-controle" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
  return <ViewTransition exit="recolher-esqueleto" default="none">{esqueleto}</ViewTransition>;
}

/** Esqueleto da página do produto: voltar, título, preço, texto e foto. */
export function EsqueletoProduto() {
  const esqueleto = (
    <main aria-busy="true" className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-4 pb-10">
      <p className="sr-only" role="status">
        Carregando o produto…
      </p>
      <Bloco className="h-toque w-28 rounded-full" />
      <div className="flex flex-col gap-2">
        <Bloco className="h-7.5 w-2/3 rounded-controle" />
        <Bloco className="h-7 w-24 rounded-controle" />
        <Bloco className="h-6 w-full rounded-controle" />
      </div>
      <Bloco className="aspect-[4/3] w-full rounded-cartao" />
    </main>
  );
  return <ViewTransition exit="recolher-esqueleto" default="none">{esqueleto}</ViewTransition>;
}
