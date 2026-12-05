// Página inicial: lista os restaurantes de demonstração, cada um com a própria identidade.
import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import type { RestauranteListaViewModel } from "../view-models/lista-restaurantes-view-model";

/** Props da lista de restaurantes. */
type ListaRestaurantesViewProps = {
  /** Restaurantes já montados para a lista. */
  restaurantes: RestauranteListaViewModel[];
};

/** Lista de cardápios de demonstração; cada card usa as cores do restaurante. */
export function ListaRestaurantesView({ restaurantes }: ListaRestaurantesViewProps) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-4 py-8 sm:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-tight font-bold tracking-tight">Cardápio 3D</h1>
        <p className="text-base leading-6 text-marca-texto-suave">
          Veja os pratos em 3D e experimente como ficam na sua mesa.
        </p>
      </div>

      <section aria-labelledby="titulo-demos" className="flex flex-col gap-4">
        <h2 id="titulo-demos" className="text-lg leading-6 font-semibold">
          Restaurantes de demonstração
        </h2>
        {restaurantes.length === 0 ? (
          <p className="rounded-controle bg-marca-superficie-2 p-4 text-marca-texto-suave">
            Nenhum cardápio disponível no momento.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {restaurantes.map((restaurante) => (
              <li key={restaurante.slug} className="rounded-cartao has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marca-foco">
                <Link
                  href={restaurante.href}
                  style={restaurante.estilo}
                  className="flex min-h-toque items-center gap-3 rounded-cartao bg-marca-primaria p-4 text-marca-sobre-primaria shadow-cartao focus-visible:outline-hidden"
                >
                  <Image src={restaurante.logo} alt="" width={40} height={40} className="size-10 shrink-0 rounded-controle object-cover" />
                  <span className="min-w-0 flex-1 leading-snug font-semibold wrap-anywhere">{restaurante.nome}</span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
