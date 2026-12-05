// Dados mocados dos restaurantes de demonstração. Serão trocados pela API/banco
// quando o painel existir. Dois restaurantes com temas diferentes provam o
// white-label e o isolamento: cada um só referencia arquivos em /modelos/<slug>/.
import type { Categoria } from "../models/categoria";
import type { Produto } from "../models/produto";
import type { Restaurante } from "../models/restaurante";

/** Crédito do abacate demonstrativo (ver modelos-fonte/demo/CREDITOS.md). */
const CREDITO_ABACATE =
  "Avocado — Khronos glTF-Sample-Assets (Microsoft, 2017), licença CC0 1.0. Modelo demonstrativo: alimento genérico, não é reprodução de um prato real.";

/** Restaurantes de demonstração. */
export const RESTAURANTES_DEMO: readonly Restaurante[] = [
  {
    slug: "demo",
    nome: "Restaurante Demonstração",
    logo: "/modelos/demo/logo.svg",
    tema: { primaria: "#14532d", secundaria: "#f59e0b", fundo: "#fafaf9", texto: "#1c1917" },
    // Link de exemplo (placeholder): troque pelo link real de avaliação do restaurante.
    avaliacaoGoogleUrl: "https://search.google.com/local/writereview?placeid=EXEMPLO-DEMONSTRACAO",
  },
  {
    slug: "bistro-aurora",
    nome: "Bistrô Aurora (exemplo)",
    logo: "/modelos/bistro-aurora/logo.svg",
    tema: { primaria: "#7c2d12", secundaria: "#fbbf24", fundo: "#1c1917", texto: "#f5f5f4" },
    // DECISÃO: este restaurante fica sem link de avaliação de propósito, para
    // demonstrar que o QR Code some quando não há link cadastrado.
  },
];

/** Categorias de todos os restaurantes de demonstração. */
export const CATEGORIAS_DEMO: readonly Categoria[] = [
  { id: "demo-teste", restauranteSlug: "demo", slug: "teste-de-escala", nome: "Teste de escala", ordem: 1 },
  { id: "demo-entradas", restauranteSlug: "demo", slug: "entradas", nome: "Entradas", ordem: 2 },
  { id: "demo-bebidas", restauranteSlug: "demo", slug: "bebidas", nome: "Bebidas", ordem: 3 },
  { id: "aurora-pratos", restauranteSlug: "bistro-aurora", slug: "pratos", nome: "Pratos principais", ordem: 1 },
  { id: "aurora-sobremesas", restauranteSlug: "bistro-aurora", slug: "sobremesas", nome: "Sobremesas", ordem: 2 },
];

/** Produtos de todos os restaurantes de demonstração. */
export const PRODUTOS_DEMO: readonly Produto[] = [
  {
    id: "demo-prato-referencia",
    restauranteSlug: "demo",
    slug: "prato-referencia-28cm",
    categoriaSlug: "teste-de-escala",
    nome: "Prato de referência — teste de escala",
    descricao:
      "Recurso de teste: prato raso de 28 cm de diâmetro, sem comida. Serve para comparar o modelo em realidade aumentada com um prato físico medido.",
    // DECISÃO: item de teste, sem preço de venda.
    precoCentavos: 0,
    foto: {
      url: "/modelos/demo/foto-prato-referencia.svg",
      descricao: "Ilustração de um prato branco de 28 cm visto de cima",
      ilustrativa: true,
    },
    modelo: {
      glbUrl: "/modelos/demo/prato-teste-28cm.glb",
      // DECISÃO: a capa do modelo usa a ilustração deste cardápio até o preparo dos
      // modelos entregar /modelos/demo/<nome>-capa.*; o maestro troca na integração.
      posterUrl: "/modelos/demo/foto-prato-referencia.svg",
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
      // Nada foi medido em aparelho ainda; o preparo dos modelos atualiza este estado.
      validacaoEscala: "pendente",
      arHabilitado: true,
      origem: "modelagem",
      credito: "Recurso de teste gerado para o projeto (não é um prato do cardápio).",
    },
  },
  {
    id: "demo-abacate",
    restauranteSlug: "demo",
    slug: "abacate-demonstrativo",
    categoriaSlug: "entradas",
    nome: "Abacate (modelo demonstrativo)",
    descricao:
      "Modelo 3D demonstrativo de um abacate, usado para mostrar como um alimento aparece na sua mesa. Não representa um prato real do restaurante.",
    precoCentavos: 1290,
    foto: {
      url: "/modelos/demo/foto-abacate.svg",
      descricao: "Ilustração de meio abacate com caroço",
      ilustrativa: true,
    },
    modelo: {
      glbUrl: "/modelos/demo/abacate.glb",
      posterUrl: "/modelos/demo/foto-abacate.svg",
      // Medidas provisórias: trocar pelas de public/modelos/demo/medidas.json
      // quando o preparo dos modelos (Codex #2) entregar a calibração.
      dimensoes: { larguraCm: 10, profundidadeCm: 7, alturaCm: 4 },
      validacaoEscala: "pendente",
      arHabilitado: true,
      origem: "demonstrativo",
      credito: CREDITO_ABACATE,
    },
  },
  {
    id: "demo-pao-de-queijo",
    restauranteSlug: "demo",
    slug: "pao-de-queijo",
    categoriaSlug: "entradas",
    nome: "Pão de queijo (porção)",
    descricao: "Porção com 6 unidades. Produto sem modelo 3D: aparece só com foto.",
    precoCentavos: 1890,
    foto: {
      url: "/modelos/demo/foto-pao-de-queijo.svg",
      descricao: "Ilustração de uma porção de pães de queijo",
      ilustrativa: true,
    },
  },
  {
    id: "demo-suco",
    restauranteSlug: "demo",
    slug: "suco-de-laranja",
    categoriaSlug: "bebidas",
    nome: "Suco de laranja",
    descricao: "Copo de 300 ml, feito na hora.",
    precoCentavos: 990,
    foto: {
      url: "/modelos/demo/foto-suco-de-laranja.svg",
      descricao: "Ilustração de um copo de suco de laranja",
      ilustrativa: true,
    },
  },
  {
    id: "aurora-risoto",
    restauranteSlug: "bistro-aurora",
    slug: "risoto-de-cogumelos",
    categoriaSlug: "pratos",
    nome: "Risoto de cogumelos",
    descricao: "Arroz arbóreo, cogumelos frescos e parmesão.",
    precoCentavos: 5890,
    foto: {
      url: "/modelos/bistro-aurora/foto-risoto.svg",
      descricao: "Ilustração de um prato de risoto",
      ilustrativa: true,
    },
  },
  {
    id: "aurora-file",
    restauranteSlug: "bistro-aurora",
    slug: "file-ao-molho",
    categoriaSlug: "pratos",
    nome: "Filé ao molho de vinho",
    descricao: "Filé grelhado, molho de vinho tinto e purê de batata.",
    precoCentavos: 7490,
    foto: {
      url: "/modelos/bistro-aurora/foto-file.svg",
      descricao: "Ilustração de um filé com purê",
      ilustrativa: true,
    },
  },
  {
    id: "aurora-pudim",
    restauranteSlug: "bistro-aurora",
    slug: "pudim",
    categoriaSlug: "sobremesas",
    nome: "Pudim de leite",
    descricao: "Fatia generosa com calda de caramelo.",
    precoCentavos: 1890,
    foto: {
      url: "/modelos/bistro-aurora/foto-pudim.svg",
      descricao: "Ilustração de uma fatia de pudim",
      ilustrativa: true,
    },
  },
];
