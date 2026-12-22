// Dados de demonstração usados pela semente e pelos testes.
// Cada restaurante referencia arquivos da própria pasta /modelos/<slug>/.
import type { Categoria } from "../models/categoria";
import type { Produto } from "../models/produto";
import type { Restaurante } from "../models/restaurante";

/** Crédito do abacate demonstrativo (ver modelos-fonte/demo/CREDITOS.md). */
const CREDITO_ABACATE =
  "Avocado — Khronos glTF-Sample-Assets (Microsoft, 2017), licença CC0 1.0. Modelo demonstrativo: alimento genérico, não é reprodução de um prato real.";

/**
 * Restaurantes de demonstração.
 * DECISÃO (chore/um-restaurante): o MVP sai com um único restaurante de teste, o `demo`.
 * Testes que precisam de um segundo restaurante criam o próprio (src/test/restaurante-extra.ts).
 */
export const RESTAURANTES_DEMO: readonly Restaurante[] = [
  {
    slug: "demo",
    // O nome avisa que é um cardápio de exemplo (achado O8 do teste 4).
    nome: "Restaurante Demonstração (exemplo)",
    descricao: "Cardápio de demonstração com pratos em 3D e realidade aumentada.",
    logo: "/modelos/demo/logo.svg",
    // Paleta "Brasa": fundo quase preto, laranja-tomate e açafrão (contraste AA em tudo).
    tema: { primaria: "#ff5a1f", secundaria: "#ffc93c", fundo: "#120d0b", texto: "#fff4e8" },
    // Link de exemplo (placeholder): troque pelo link real de avaliação do restaurante.
    avaliacaoGoogleUrl: "https://search.google.com/local/writereview?placeid=EXEMPLO-DEMONSTRACAO",
    // DECISÃO (feat/idiomas): só o demo vem com inglês e espanhol ligados, para mostrar o seletor.
    idiomas: ["en", "es"],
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
];
