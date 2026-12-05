// Esqueletos mostrados enquanto o cardápio ou o produto carregam (loading.tsx).
// Ficam dentro do layout do restaurante: o cabeçalho com o QR continua visível.

/**
 * Bloco que pulsa no lugar de um conteúdo. Sem pulsar para quem pede menos
 * movimento (motion-safe), como pede docs/DESIGN.md (seção 8).
 */
function Bloco({ className }: { /** Tamanho e forma do bloco (classes Tailwind). */ className: string }) {
  return <div aria-hidden="true" className={`rounded-lg bg-marca-superficie-2 motion-safe:animate-pulse ${className}`} />;
}

/** Esqueleto da lista do cardápio: busca, chips e cards no tamanho do card real. */
export function EsqueletoCardapio() {
  return (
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
      <Bloco className="h-6 w-32" />
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            data-testid="esqueleto-card"
            className="flex min-h-30 overflow-hidden rounded-cartao border border-marca-borda bg-marca-superficie"
          >
            <Bloco className="w-28 shrink-0 self-stretch rounded-none" />
            <div className="flex flex-1 flex-col justify-center gap-2 p-3">
              <Bloco className="h-4 w-3/4" />
              <Bloco className="h-3.5 w-1/2" />
              <Bloco className="h-5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

/** Esqueleto da página do produto: voltar, foto, título, preço e texto. */
export function EsqueletoProduto() {
  return (
    <main aria-busy="true" className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-4 pb-10">
      <p className="sr-only" role="status">
        Carregando o produto…
      </p>
      <Bloco className="h-11 w-48 rounded-full" />
      <Bloco className="aspect-[4/3] w-full rounded-xl" />
      <Bloco className="h-8 w-2/3" />
      <Bloco className="h-6 w-24" />
      <Bloco className="h-16 w-full" />
    </main>
  );
}
