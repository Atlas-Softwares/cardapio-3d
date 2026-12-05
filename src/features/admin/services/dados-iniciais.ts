import { listarCategorias, listarProdutos, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { exigirAcesso, type DadosPainel, type UsuarioPainel } from "../models/painel";

/** Carrega uma cópia dos mocks publicados para o restaurante autorizado. */
export async function obterDadosPainel(usuario: UsuarioPainel | null, restauranteSlug: string): Promise<DadosPainel> {
  exigirAcesso(usuario, restauranteSlug);
  const [restaurante, categorias, produtos] = await Promise.all([
    obterRestaurante(restauranteSlug), listarCategorias(restauranteSlug), listarProdutos(restauranteSlug),
  ]);
  const identidade = restaurante;
  if (!identidade) throw new Error("Restaurante indisponível.");
  return structuredClone({
    restaurante: identidade,
    categorias,
    produtos: produtos.map((produto) => ({ ...produto, dimensoes: produto.modelo?.dimensoes })),
  });
}
