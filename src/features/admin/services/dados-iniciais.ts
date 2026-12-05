import { listarCategorias, listarProdutos, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import { exigirAcesso, type DadosPainel, type UsuarioPainel } from "../models/painel";

/** Carrega uma cópia dos mocks publicados para o restaurante autorizado. */
export async function obterDadosPainel(usuario: UsuarioPainel | null, restauranteSlug: string): Promise<DadosPainel> {
  exigirAcesso(usuario, restauranteSlug);
  const [restaurante, categorias, produtos] = await Promise.all([
    obterRestaurante(restauranteSlug), listarCategorias(restauranteSlug), listarProdutos(restauranteSlug),
  ]);
  // DECISÃO: a conta da Cantina já funciona enquanto o cardápio dessa frente chega à integração.
  const identidade = restaurante ?? (restauranteSlug === "cantina-da-praca"
    ? { slug: restauranteSlug, nome: "Cantina da Praça", tema: TEMA_PADRAO, logo: "" }
    : null);
  if (!identidade) throw new Error("Restaurante indisponível.");
  return structuredClone({
    restaurante: identidade,
    categorias,
    produtos: produtos.map((produto) => ({ ...produto, dimensoes: produto.modelo?.dimensoes })),
  });
}
