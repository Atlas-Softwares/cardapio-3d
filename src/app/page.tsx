// Página inicial: lista os restaurantes de demonstração (prova do white-label).
import { listarRestaurantes } from "@/features/cardapio/services/cardapio-service";
import { montarListaRestaurantes } from "@/features/cardapio/view-models/lista-restaurantes-view-model";
import { ListaRestaurantesView } from "@/features/cardapio/views/lista-restaurantes-view";

/** Busca os restaurantes e mostra a lista com a identidade de cada um. */
export default async function HomePage() {
  const restaurantes = await listarRestaurantes();
  return <ListaRestaurantesView restaurantes={montarListaRestaurantes(restaurantes)} />;
}
