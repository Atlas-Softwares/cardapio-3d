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
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Cardápio 3D</h1>
        <p>Cardápio digital white-label com visualização dos pratos em 3D e realidade aumentada.</p>
      </div>

      <section aria-labelledby="titulo-demos" className="flex flex-col gap-3">
        <h2 id="titulo-demos" className="text-lg font-semibold">
          Restaurantes de demonstração
        </h2>
        <ul className="flex flex-col gap-3">
          {restaurantes.map((restaurante) => (
            <li key={restaurante.slug}>
              <Link
                href={restaurante.href}
                style={restaurante.estilo}
                className="flex min-h-11 items-center gap-3 rounded-xl bg-marca-primaria p-3 text-(--marca-sobre-primaria)"
              >
                <Image src={restaurante.logo} alt="" width={44} height={44} className="size-11 shrink-0 rounded-md" />
                <span className="flex-1 font-medium">{restaurante.nome}</span>
                <ChevronRight aria-hidden="true" className="size-5" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
