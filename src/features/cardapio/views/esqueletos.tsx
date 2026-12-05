// Esqueletos mostrados enquanto o cardápio ou o produto carregam (loading.tsx).
// Ficam dentro do layout do restaurante: o cabeçalho com o QR continua visível.

/** Bloco cinza que pulsa no lugar de um conteúdo. */
function Bloco({ className }: { /** Tamanho e forma do bloco (classes Tailwind). */ className: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-marca-texto/10 ${className}`} />;
}

/** Esqueleto da lista do cardápio: busca, categorias e alguns cards. */
export function EsqueletoCardapio() {
  return (
    <main aria-busy="true" className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-4 pb-10">
      <p className="sr-only" role="status">
        Carregando o cardápio…
      </p>
      <Bloco className="h-11 w-full rounded-full" />
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <Bloco key={i} className="h-11 w-28 rounded-full" />
        ))}
      </div>
      <Bloco className="h-7 w-40" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} data-testid="esqueleto-card" className="flex gap-3 rounded-xl border border-marca-texto/10 p-2">
            <Bloco className="h-24 w-32 shrink-0" />
            <div className="flex flex-1 flex-col justify-center gap-2">
              <Bloco className="h-4 w-3/4" />
              <Bloco className="h-4 w-1/3" />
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
