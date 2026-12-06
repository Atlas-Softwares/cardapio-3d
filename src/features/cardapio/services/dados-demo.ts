// Dados de demonstração usados pela semente e pelos testes.
// Cada restaurante referencia arquivos da própria pasta /modelos/<slug>/.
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
    // Como os outros dois, o nome avisa que é um cardápio de exemplo (achado O8 do teste 4).
    nome: "Restaurante Demonstração (exemplo)",
    descricao: "Cardápio de demonstração com pratos em 3D e realidade aumentada.",
    logo: "/modelos/demo/logo.svg",
    tema: { primaria: "#14532d", secundaria: "#f59e0b", fundo: "#fafaf9", texto: "#1c1917" },
    // Link de exemplo (placeholder): troque pelo link real de avaliação do restaurante.
    avaliacaoGoogleUrl: "https://search.google.com/local/writereview?placeid=EXEMPLO-DEMONSTRACAO",
    // DECISÃO (feat/idiomas): só o demo vem com inglês e espanhol ligados, para mostrar o seletor.
    idiomas: ["en", "es"],
  },
  {
    slug: "bistro-aurora",
    nome: "Bistrô Aurora (exemplo)",
    descricao: "Bistrô fictício de exemplo: risotos, carnes e sobremesas da casa.",
    logo: "/modelos/bistro-aurora/logo.svg",
    tema: { primaria: "#7c2d12", secundaria: "#fbbf24", fundo: "#1c1917", texto: "#f5f5f4" },
    // DECISÃO: este restaurante fica sem link de avaliação de propósito, para
    // demonstrar que o QR Code some quando não há link cadastrado.
  },
  {
    slug: "cantina-da-praca",
    nome: "Cantina da Praça (exemplo)",
    descricao: "Cantina fictícia de exemplo: massas caseiras e bebidas geladas.",
    logo: "/modelos/cantina-da-praca/logo.svg",
    tema: { primaria: "#1e3a8a", secundaria: "#f97316", fundo: "#fff7ed", texto: "#1c1917" },
    // Link de exemplo (placeholder): troque pelo link real de avaliação do restaurante.
    avaliacaoGoogleUrl: "https://g.page/r/EXEMPLO-CANTINA-DA-PRACA/review",
  },
];

/** Categorias de todos os restaurantes de demonstração. */
export const CATEGORIAS_DEMO: readonly Categoria[] = [
  { id: "demo-teste", restauranteSlug: "demo", slug: "teste-de-escala", nome: "Teste de escala", ordem: 1,
    traducoes: { en: { nome: "Scale test" }, es: { nome: "Prueba de escala" } } },
  { id: "demo-entradas", restauranteSlug: "demo", slug: "entradas", nome: "Entradas", ordem: 2,
    traducoes: { en: { nome: "Starters" }, es: { nome: "Entrantes" } } },
  { id: "demo-bebidas", restauranteSlug: "demo", slug: "bebidas", nome: "Bebidas", ordem: 3,
    traducoes: { en: { nome: "Drinks" }, es: { nome: "Bebidas" } } },
  { id: "aurora-pratos", restauranteSlug: "bistro-aurora", slug: "pratos", nome: "Pratos principais", ordem: 1 },
  { id: "aurora-sobremesas", restauranteSlug: "bistro-aurora", slug: "sobremesas", nome: "Sobremesas", ordem: 2 },
  { id: "cantina-teste", restauranteSlug: "cantina-da-praca", slug: "teste-de-escala", nome: "Teste de escala", ordem: 1 },
  { id: "cantina-massas", restauranteSlug: "cantina-da-praca", slug: "massas", nome: "Massas", ordem: 2 },
  { id: "cantina-bebidas", restauranteSlug: "cantina-da-praca", slug: "bebidas", nome: "Bebidas", ordem: 3 },
];

/** Produtos de todos os restaurantes de demonstração. */
export const PRODUTOS_DEMO: readonly Produto[] = [
  {
    id: "demo-prato-referencia",
    traducoes: {
      en: { nome: "Reference plate — scale test", descricao: "Test item: a 28 cm flat plate, with no food. Use it to compare the augmented reality model with a measured real plate." },
      es: { nome: "Plato de referencia — prueba de escala", descricao: "Recurso de prueba: plato llano de 28 cm de diámetro, sin comida. Sirve para comparar el modelo en realidad aumentada con un plato real medido." },
    },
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
      // DECISÃO: a capa do modelo é a foto do produto (ESCOPO item 5: "foto de capa").
      posterUrl: "/modelos/demo/foto-prato-referencia.svg",
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
      // Conferido no arquivo (npm run modelos:validar); falta o teste em celular com prato real.
      validacaoEscala: "validada-arquivo",
      arHabilitado: true,
      origem: "modelagem",
      credito: "Recurso de teste gerado para o projeto (não é um prato do cardápio).",
    },
  },
  {
    id: "demo-abacate",
    traducoes: {
      en: { nome: "Avocado (demo model)", descricao: "Demo 3D model of an avocado, used to show how a food item looks on your table. It is not a real dish from the restaurant." },
      es: { nome: "Aguacate (modelo de demostración)", descricao: "Modelo 3D de demostración de un aguacate, para mostrar cómo se ve un alimento en tu mesa. No representa un plato real del restaurante." },
    },
    restauranteSlug: "demo",
    slug: "abacate-demonstrativo",
    dietas: ["vegano", "vegetariano", "sem-gluten", "sem-lactose"],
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
      // Medidas calibradas no arquivo (public/modelos/demo/medidas.json).
      dimensoes: { larguraCm: 10, profundidadeCm: 6.8, alturaCm: 4.4 },
      validacaoEscala: "validada-arquivo",
      arHabilitado: true,
      origem: "demonstrativo",
      credito: CREDITO_ABACATE,
    },
  },
  {
    id: "demo-pao-de-queijo",
    // Só o nome traduzido: a descrição em português mostra a regra "sem tradução, fica o original".
    traducoes: { en: { nome: "Brazilian cheese bread (portion)" }, es: { nome: "Pan de queso (porción)" } },
    restauranteSlug: "demo",
    slug: "pao-de-queijo",
    alergenos: ["leite", "ovo"],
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
    traducoes: {
      en: { nome: "Orange juice", descricao: "300 ml glass, freshly squeezed." },
      es: { nome: "Jugo de naranja", descricao: "Vaso de 300 ml, hecho al momento." },
    },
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
    alergenos: ["leite"],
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
  {
    id: "cantina-prato-referencia",
    restauranteSlug: "cantina-da-praca",
    slug: "prato-referencia-28cm",
    categoriaSlug: "teste-de-escala",
    nome: "Prato de referência — teste de escala",
    descricao:
      "Recurso de teste: prato raso de 28 cm de diâmetro, sem comida, com arquivo próprio deste restaurante. Serve para comparar o modelo em realidade aumentada com um prato físico medido.",
    precoCentavos: 0,
    foto: {
      url: "/modelos/cantina-da-praca/foto-prato-referencia.svg",
      descricao: "Ilustração de um prato branco de 28 cm visto de cima",
      ilustrativa: true,
    },
    modelo: {
      // Cópia byte a byte de /modelos/demo/prato-teste-28cm.glb, guardada na pasta
      // deste restaurante para provar que os arquivos ficam separados por restaurante.
      glbUrl: "/modelos/cantina-da-praca/prato-teste-28cm.glb",
      posterUrl: "/modelos/cantina-da-praca/foto-prato-referencia.svg",
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
      // Mesmo arquivo já conferido na demo; falta o teste em celular com prato real.
      validacaoEscala: "validada-arquivo",
      arHabilitado: true,
      origem: "modelagem",
      credito: "Recurso de teste gerado para o projeto (não é um prato do cardápio).",
    },
  },
  {
    id: "cantina-espaguete",
    restauranteSlug: "cantina-da-praca",
    slug: "espaguete-a-bolonhesa",
    categoriaSlug: "massas",
    nome: "Espaguete à bolonhesa",
    descricao: "Massa fresca com molho de carne cozido lentamente.",
    precoCentavos: 3990,
    foto: { url: "/modelos/cantina-da-praca/foto-espaguete.svg", descricao: "Ilustração de um prato de espaguete com molho", ilustrativa: true },
  },
  {
    id: "cantina-lasanha",
    restauranteSlug: "cantina-da-praca",
    slug: "lasanha",
    categoriaSlug: "massas",
    nome: "Lasanha da casa",
    descricao: "Camadas de massa, molho de tomate, presunto e queijo gratinado.",
    precoCentavos: 4490,
    foto: { url: "/modelos/cantina-da-praca/foto-lasanha.svg", descricao: "Ilustração de uma fatia de lasanha", ilustrativa: true },
  },
  {
    id: "cantina-nhoque",
    restauranteSlug: "cantina-da-praca",
    slug: "nhoque-ao-sugo",
    categoriaSlug: "massas",
    nome: "Nhoque ao sugo",
    descricao: "Nhoque de batata com molho de tomate e manjericão.",
    precoCentavos: 3790,
    foto: { url: "/modelos/cantina-da-praca/foto-nhoque.svg", descricao: "Ilustração de um prato de nhoque com molho de tomate", ilustrativa: true },
  },
  {
    id: "cantina-limonada",
    restauranteSlug: "cantina-da-praca",
    slug: "limonada",
    categoriaSlug: "bebidas",
    nome: "Limonada",
    descricao: "Copo de 400 ml, com ou sem açúcar.",
    precoCentavos: 890,
    foto: { url: "/modelos/cantina-da-praca/foto-limonada.svg", descricao: "Ilustração de um copo de limonada", ilustrativa: true },
  },
  {
    id: "cantina-agua",
    restauranteSlug: "cantina-da-praca",
    slug: "agua-mineral",
    categoriaSlug: "bebidas",
    nome: "Água mineral",
    descricao: "Garrafa de 500 ml, com ou sem gás.",
    precoCentavos: 590,
    foto: { url: "/modelos/cantina-da-praca/foto-agua.svg", descricao: "Ilustração de uma garrafa de água", ilustrativa: true },
  },
];
