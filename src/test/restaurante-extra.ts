// Segundo restaurante, só dos testes (chore/um-restaurante): a semente cria apenas o `demo`,
// e os testes que conferem isolamento, tema escuro ou a falta do link de avaliação usam este.
import type { Categoria } from "@/features/cardapio/models/categoria";
import type { Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";

/** Restaurante de teste com tema escuro, sem link de avaliação e sem modelo 3D. */
export const RESTAURANTE_EXTRA: Restaurante = {
  slug: "casa-noturna",
  nome: "Casa Noturna (teste)",
  descricao: "Restaurante fictício dos testes: tema escuro e sem link de avaliação.",
  logo: "/marca-restaurante-padrao.svg",
  tema: { primaria: "#7c2d12", secundaria: "#fbbf24", fundo: "#1c1917", texto: "#f5f5f4" },
};

/** Categorias do restaurante de teste. */
export const CATEGORIAS_EXTRA: readonly Categoria[] = [
  { id: "extra-pratos", restauranteSlug: RESTAURANTE_EXTRA.slug, slug: "pratos", nome: "Pratos principais", ordem: 1 },
  { id: "extra-sobremesas", restauranteSlug: RESTAURANTE_EXTRA.slug, slug: "sobremesas", nome: "Sobremesas", ordem: 2 },
];

/** Produtos do restaurante de teste, todos só com foto. */
export const PRODUTOS_EXTRA: readonly Produto[] = [
  {
    id: "extra-risoto", restauranteSlug: RESTAURANTE_EXTRA.slug, slug: "risoto-de-cogumelos", categoriaSlug: "pratos",
    nome: "Risoto de cogumelos", descricao: "Arroz arbóreo, cogumelos frescos e parmesão.", precoCentavos: 5890,
    foto: { url: "/marca-restaurante-padrao.svg", descricao: "Ilustração de um prato de risoto", ilustrativa: true },
  },
  {
    id: "extra-pudim", restauranteSlug: RESTAURANTE_EXTRA.slug, slug: "pudim", categoriaSlug: "sobremesas",
    nome: "Pudim de leite", descricao: "Fatia de pudim com calda de caramelo.", precoCentavos: 1490,
    foto: { url: "/marca-restaurante-padrao.svg", descricao: "Ilustração de uma fatia de pudim", ilustrativa: true },
  },
];
