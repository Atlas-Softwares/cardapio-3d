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

/**
 * Lista de cardápios de demonstração. Abre com o nome do produto em letreiro grande sobre
 * o vermelho da marca (texto branco, 5,4:1); cada card abaixo usa as cores do restaurante.
 */
export function ListaRestaurantesView({ restaurantes }: ListaRestaurantesViewProps) {
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="bg-cardapio3d-vermelho text-white">
        <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-12 pb-10 sm:pt-20 sm:pb-14">
          {/* translate="no": nome da marca, o tradutor automático não deve mexer. */}
          <h1 translate="no" className="font-letreiro text-6xl leading-[0.95] sm:text-7xl">Cardápio 3D</h1>
          <p className="max-w-sm text-lg leading-6">
            Veja os pratos em 3D e experimente como ficam na sua mesa.
          </p>
        </div>
      </div>

      <section aria-labelledby="titulo-demos" className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-8 sm:py-12">
        <h2 id="titulo-demos" className="font-letreiro text-2xl leading-7">
          Restaurantes de demonstração
        </h2>
        {restaurantes.length === 0 ? (
          <p className="rounded-controle bg-marca-superficie-2 p-4 text-marca-texto-suave">
            Nenhum cardápio disponível no momento.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {restaurantes.map((restaurante) => (
              <li key={restaurante.slug} className="rounded-cartao has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marca-foco">
                <Link
                  href={restaurante.href}
                  style={restaurante.estilo}
                  className="flex min-h-18 items-center gap-4 rounded-cartao bg-marca-primaria p-4 text-marca-sobre-primaria focus-visible:outline-hidden"
                >
                  <Image src={restaurante.logo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-controle object-cover" />
                  <span className="min-w-0 flex-1 font-letreiro text-xl leading-6 wrap-anywhere">{restaurante.nome}</span>
                  <ChevronRight aria-hidden="true" className="size-6 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
