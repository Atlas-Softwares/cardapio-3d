// Textos fixos da interface do cardápio público em português, inglês e espanhol.
// O tipo `Dicionario` obriga os três idiomas a terem as mesmas chaves (o tsc acusa a falta).
import type { Alergeno, Dieta } from "@/features/cardapio/models/alimentacao";
import type { AvisoChamado, ErroChamado, MotivoChamado } from "@/features/mesa-garcom/models/chamados";
import type { ValidacaoEscala } from "@/shared/types/modelo-3d";
import type { Idioma } from "./idiomas";

/** Todos os textos fixos do cardápio, do cabeçalho, da página do produto e do 3D/AR. */
export type Dicionario = {
  /** Seletor de idioma no cabeçalho. */
  idioma: {
    /** Rótulo acessível do seletor. */
    rotulo: string;
  };
  /** Lista do cardápio: busca, filtros, cards e estados vazios. */
  cardapio: {
    /** Título acessível da página. */
    titulo: (restaurante: string) => string;
    /** Rótulo e placeholder do campo de busca. */
    buscar: string;
    /** Botão que apaga a busca. */
    limparBusca: string;
    /** Anúncio do total encontrado. */
    encontrados: (total: number) => string;
    /** Filtro de pratos com 3D. */
    em3d: string;
    /** Grupo de chips das dietas. */
    dietas: string;
    /** Navegação pelas categorias. */
    categorias: string;
    /** Selo do card com 3D. */
    seloEm3d: string;
    /** Selo e título do aviso de prato esgotado ("Esgotado hoje"). */
    esgotado: string;
    /** Status lido enquanto a lista carrega. */
    carregando: string;
    /** Título da seção de pratos em destaque no topo. */
    destaques: string;
    /** Texto acessível das dietas que não cabem no card. */
    maisDietas: (quantidade: number) => string;
    /** Restaurante ainda sem produtos. */
    emPreparacao: string;
    /** Título sem resultado para as dietas. */
    nenhumParaDietas: string;
    /** Título sem resultado para a busca. */
    nenhumComBusca: (busca: string) => string;
    /** Título sem resultado para a busca dentro das dietas selecionadas. */
    nenhumComBuscaEDietas: (busca: string) => string;
    /** Título sem resultado só com o filtro 3D. */
    nenhumEm3d: string;
    /** Dica com dietas selecionadas. */
    dicaDietas: string;
    /** Dica com texto na busca. */
    dicaBusca: string;
    /** Dica com texto na busca e dietas selecionadas. */
    dicaBuscaEDietas: string;
    /** Dica só com o filtro 3D. */
    dicaCompleto: string;
    /** Botão que limpa busca e filtros. */
    verCompleto: string;
  };
  /** Página do produto. */
  produto: {
    /** Texto visível do link de volta. */
    cardapio: string;
    /** Nome acessível do link de volta (contém o texto visível). */
    voltarAoCardapio: string;
    /** Legenda de foto que não é do prato servido. */
    imagemIlustrativa: string;
    /** Rótulo da seção 3D. */
    pratoEm3d: string;
    /** Título das medidas. */
    tamanhoReal: string;
    /** Nome de cada medida. */
    medidas: { largura: string; profundidade: string; altura: string };
    /** Situação da conferência de escala. */
    escala: Record<ValidacaoEscala, string>;
    /** Aviso de modelo demonstrativo. */
    demonstrativo: string;
    /** Selo do 3D feito de uma foto (aproximado). */
    aproximado: string;
    /** Prefixo do crédito do arquivo 3D. */
    credito: string;
    /** Título da seção de dietas e alergênicos. */
    dietasEAlergenicos: string;
    /** Termo "Dietas". */
    dietas: string;
    /** Sem dietas declaradas. */
    dietasNaoInformadas: string;
    /** Termo "Contém". */
    contem: string;
    /** Sem alergênicos declarados. */
    alergenicosNaoInformados: string;
    /** Aviso para quem tem alergia. */
    avisoAlergia: string;
    /** Frase que segue "Esgotado hoje." na página do prato. */
    esgotadoTexto: string;
    /** Status lido enquanto a página do prato carrega. */
    carregando: string;
    /** Título do produto inexistente. */
    naoEncontrado: string;
    /** Explicação do produto inexistente. */
    naoEncontradoTexto: string;
    /** Link para a lista de restaurantes. */
    verRestaurantes: string;
  };
  /** Nome de cada dieta. */
  dieta: Record<Dieta, string>;
  /** Nome de cada alergênico. */
  alergeno: Record<Alergeno, string>;
  /** Visualizador 3D e "Ver na minha mesa". */
  visualizador: {
    /** Botão de AR. */
    verNaMesa: string;
    /** Botão de AR enquanto o 3D carrega. */
    preparando: string;
    /** Explicação abaixo do botão de AR. */
    abreCamera: string;
    /** Nome acessível do palco. */
    palco: (prato: string) => string;
    /** Texto alternativo do modelo. */
    modeloDe: (prato: string) => string;
    /** Botão que carrega o 3D. */
    girar: string;
    /** Rótulo do progresso. */
    preparando3d: string;
    /** Progresso visível. */
    preparandoPercentual: (percentual: number) => string;
    /** Dica de gesto. */
    dicaGesto: string;
    /** Falha ao carregar o 3D. */
    erroTitulo: string;
    /** Explicação da falha ao carregar. */
    erroTexto: string;
    /** Explicação quando a carga parou de avançar (rede lenta). */
    erroLentoTexto: string;
    /** Falha por falta de conexão. */
    semInternetTitulo: string;
    /** Explicação da falta de conexão (o 3D volta sozinho). */
    semInternetTexto: string;
    /** Botão de nova tentativa. */
    tentarDeNovo: string;
    /** Falha ao abrir a câmera. */
    arFalhouTitulo: string;
    /** Explicação da falha da câmera. */
    arFalhouTexto: string;
    /** Aparelho sem AR. */
    arIndisponivelTitulo: string;
    /** Explicação do aparelho sem AR. */
    arIndisponivelTexto: string;
    /** Título da folha "Como funciona". */
    folhaTitulo: string;
    /** Os 3 passos da folha. */
    passos: readonly [PassoFolha, PassoFolha, PassoFolha];
    /** Botão que abre a câmera. */
    abrirCamera: string;
    /** Botão que fecha a folha. */
    agoraNao: string;
  };
  /** QR de avaliação no Google. */
  avaliacao: {
    /** Primeira linha do botão. */
    linha1: string;
    /** Segunda linha do botão. */
    linha2: string;
    /** Título do diálogo. */
    titulo: string;
    /** Rótulo do QR ampliado. */
    qr: string;
    /** Instrução do diálogo. */
    instrucao: string;
    /** Link para avaliar. */
    abrir: string;
    /** Aviso de nova aba. */
    novaAba: string;
    /** Botão de fechar. */
    fechar: string;
  };
  /** Botão "Compartilhar" da página do prato. */
  compartilhar: {
    /** Texto do botão. */
    botao: string;
    /** Aviso depois de copiar o link. */
    copiado: string;
    /** Aviso quando nem a cópia funciona (o endereço aparece num campo). */
    falhou: string;
  };
  /** Mesa e chamada do garçom no cabeçalho. */
  mesa: {
    /** Etiqueta da mesa ("Mesa 4"). */
    etiqueta: (mesa: number) => string;
    /** Primeira linha do botão (quebra no celular). */
    chamar: string;
    /** Segunda linha do botão. */
    garcom: string;
    /** Nome acessível do botão: as duas linhas juntas (contém o texto visível). */
    chamarGarcom: string;
    /** Texto do botão durante a trava. */
    aguarde: (segundos: number) => string;
    /** Nome acessível do botão durante a trava. */
    aguardeRotulo: (segundos: number) => string;
    /** Título da folha de atendimento. */
    atendimento: (mesa: number) => string;
    /** Opções da folha. */
    motivos: Record<MotivoChamado, string>;
    /** Avisos depois do pedido. */
    avisos: Record<AvisoChamado, string>;
    /** Erros do pedido. */
    erros: Record<ErroChamado, string>;
    /** Fecha a folha. */
    fechar: string;
  };
};

/** Um passo da folha "Como funciona". */
export type PassoFolha = {
  /** Título numerado. */
  titulo: string;
  /** Explicação curta. */
  texto: string;
};

/** Português (textos originais do DESIGN.md). */
const PT: Dicionario = {
  idioma: { rotulo: "Idioma" },
  cardapio: {
    titulo: (restaurante) => `Cardápio — ${restaurante}`,
    buscar: "Buscar prato ou bebida",
    limparBusca: "Limpar busca",
    encontrados: (total) => `${total} ${total === 1 ? "produto encontrado" : "produtos encontrados"}`,
    em3d: "Em 3D",
    dietas: "Dietas",
    categorias: "Categorias",
    seloEm3d: "Disponível em 3D",
    esgotado: "Esgotado hoje",
    carregando: "Carregando o cardápio…",
    destaques: "Destaques",
    maisDietas: (quantidade) => `Mais ${quantidade} ${quantidade === 1 ? "dieta" : "dietas"}`,
    emPreparacao: "Cardápio em preparação. Volte em breve.",
    nenhumParaDietas: "Nenhum prato para as dietas selecionadas",
    nenhumComBusca: (busca) => `Nenhum prato com “${busca}”`,
    nenhumComBuscaEDietas: (busca) => `Nenhum prato com “${busca}” nas dietas selecionadas`,
    nenhumEm3d: "Nenhum prato em 3D",
    dicaDietas: "Altere os filtros ou veja o cardápio completo.",
    dicaBusca: "Confira a escrita ou veja o cardápio completo.",
    dicaBuscaEDietas: "Confira a escrita, altere os filtros ou veja o cardápio completo.",
    dicaCompleto: "Veja o cardápio completo.",
    verCompleto: "Ver cardápio completo",
  },
  produto: {
    cardapio: "Cardápio",
    voltarAoCardapio: "Voltar ao cardápio",
    imagemIlustrativa: "Imagem ilustrativa",
    pratoEm3d: "Prato em 3D",
    tamanhoReal: "Tamanho real do prato",
    medidas: { largura: "Largura", profundidade: "Profundidade", altura: "Altura" },
    escala: {
      pendente: "Escala ainda em conferência",
      "validada-arquivo": "Escala conferida no arquivo 3D",
      "validada-aparelho": "Escala conferida em celular com prato real",
      reprovada: "Escala reprovada",
    },
    demonstrativo: "Modelo demonstrativo: mostra como um alimento aparece na mesa, mas não reproduz o prato servido.",
    aproximado: "3D aproximado, feito a partir de uma foto do prato: o volume da comida pode ser diferente do prato servido.",
    credito: "Crédito:",
    dietasEAlergenicos: "Dietas e alergênicos",
    dietas: "Dietas",
    dietasNaoInformadas: "Não informadas",
    contem: "Contém",
    alergenicosNaoInformados: "Alergênicos não informados",
    avisoAlergia: "Informação do restaurante. Em caso de alergia, confirme com a equipe.",
    esgotadoTexto: "Este prato acabou por hoje. Confira com a equipe outras opções.",
    carregando: "Carregando o produto…",
    naoEncontrado: "Produto não encontrado",
    naoEncontradoTexto: "Este item não está no cardápio. Ele pode ter saído do cardápio ou o endereço está incompleto.",
    verRestaurantes: "Ver os restaurantes",
  },
  dieta: { vegano: "Vegano", vegetariano: "Vegetariano", "sem-gluten": "Sem glúten", "sem-lactose": "Sem lactose" },
  alergeno: {
    gluten: "Glúten", leite: "Leite", ovo: "Ovo", amendoim: "Amendoim",
    castanhas: "Castanhas", soja: "Soja", peixe: "Peixe", crustaceos: "Crustáceos",
  },
  visualizador: {
    verNaMesa: "Ver na minha mesa",
    preparando: "Preparando o prato…",
    abreCamera: "Abre a câmera e mostra o prato no tamanho real",
    palco: (prato) => `${prato} em 3D`,
    modeloDe: (prato) => `Modelo 3D de ${prato}`,
    girar: "Girar em 3D",
    preparando3d: "Preparando o prato em 3D",
    preparandoPercentual: (percentual) => `Preparando o prato em 3D… ${percentual}%`,
    dicaGesto: "Arraste para girar · pince para aproximar",
    erroTitulo: "Não foi possível carregar o 3D",
    erroTexto: "Pode ser a internet. A foto e as medidas continuam aqui.",
    erroLentoTexto: "A internet está lenta e o 3D parou de carregar. A foto e as medidas continuam aqui.",
    semInternetTitulo: "Você está sem internet",
    semInternetTexto: "O 3D carrega sozinho quando a conexão voltar. A foto e as medidas continuam aqui.",
    tentarDeNovo: "Tentar de novo",
    arFalhouTitulo: "Não foi possível abrir a câmera",
    arFalhouTexto: "Gire o prato aqui com o dedo. Você pode tentar de novo depois.",
    arIndisponivelTitulo: "Este aparelho não abre a câmera em 3D",
    arIndisponivelTexto: "Tudo bem: gire o prato aqui com o dedo e veja o tamanho real abaixo.",
    folhaTitulo: "Ver o prato na sua mesa",
    passos: [
      { titulo: "1. Permita a câmera", texto: "O celular vai pedir. É só para mostrar o prato." },
      { titulo: "2. Aponte para a mesa", texto: "Mova o celular devagar até aparecer a marcação." },
      { titulo: "3. Toque para colocar o prato", texto: "Ele aparece no tamanho real. Ande em volta para ver." },
    ],
    abrirCamera: "Abrir a câmera",
    agoraNao: "Agora não",
  },
  avaliacao: {
    linha1: "Avalie",
    linha2: "no Google",
    titulo: "Avalie a gente no Google",
    qr: "QR Code da página de avaliação no Google",
    instrucao: "Aponte a câmera de outro celular para o código, ou toque no botão para abrir a página de avaliação.",
    abrir: "Abrir avaliação no Google",
    novaAba: " (abre em nova aba)",
    fechar: "Fechar",
  },
  compartilhar: { botao: "Compartilhar", copiado: "Link copiado", falhou: "Não deu para copiar. Copie o endereço abaixo." },
  mesa: {
    etiqueta: (mesa) => `Mesa ${mesa}`,
    chamar: "Chamar",
    garcom: "garçom",
    chamarGarcom: "Chamar garçom",
    aguarde: (segundos) => `Aguarde ${segundos}s`,
    aguardeRotulo: (segundos) => `Aguarde ${segundos}s para chamar o garçom de novo`,
    atendimento: (mesa) => `Atendimento da mesa ${mesa}`,
    motivos: { garcom: "Chamar o garçom", conta: "Pedir a conta" },
    avisos: { enviado: "A equipe foi avisada.", aberto: "A equipe já tem esse pedido.", aguarde: "Aguarde antes de fazer outro chamado." },
    erros: { indisponivel: "Os chamados estão indisponíveis para esta mesa.", falhou: "Não foi possível enviar. Tente novamente." },
    fechar: "Fechar",
  },
};

/** Inglês. */
const EN: Dicionario = {
  idioma: { rotulo: "Language" },
  cardapio: {
    titulo: (restaurante) => `Menu — ${restaurante}`,
    buscar: "Search dishes or drinks",
    limparBusca: "Clear search",
    encontrados: (total) => `${total} ${total === 1 ? "item found" : "items found"}`,
    em3d: "In 3D",
    dietas: "Diets",
    categorias: "Categories",
    seloEm3d: "Available in 3D",
    esgotado: "Sold out today",
    carregando: "Loading the menu…",
    destaques: "Featured",
    maisDietas: (quantidade) => `${quantidade} more ${quantidade === 1 ? "diet" : "diets"}`,
    emPreparacao: "Menu coming soon. Please check back later.",
    nenhumParaDietas: "No dishes for the selected diets",
    nenhumComBusca: (busca) => `No dishes matching “${busca}”`,
    nenhumComBuscaEDietas: (busca) => `No dishes matching “${busca}” for the selected diets`,
    nenhumEm3d: "No dishes in 3D",
    dicaDietas: "Change the filters or see the full menu.",
    dicaBusca: "Check the spelling or see the full menu.",
    dicaBuscaEDietas: "Check the spelling, change the filters or see the full menu.",
    dicaCompleto: "See the full menu.",
    verCompleto: "See full menu",
  },
  produto: {
    cardapio: "Menu",
    voltarAoCardapio: "Back to the menu",
    imagemIlustrativa: "Illustrative image",
    pratoEm3d: "Dish in 3D",
    tamanhoReal: "Actual size of the dish",
    medidas: { largura: "Width", profundidade: "Depth", altura: "Height" },
    escala: {
      pendente: "Scale still being checked",
      "validada-arquivo": "Scale checked in the 3D file",
      "validada-aparelho": "Scale checked on a phone with the real dish",
      reprovada: "Scale rejected",
    },
    demonstrativo: "Demo model: shows how a food item looks on the table, but it is not the dish served.",
    aproximado: "Approximate 3D, made from a photo of the dish: the food volume may differ from the dish served.",
    credito: "Credit:",
    dietasEAlergenicos: "Diets and allergens",
    dietas: "Diets",
    dietasNaoInformadas: "Not provided",
    contem: "Contains",
    alergenicosNaoInformados: "Allergens not provided",
    avisoAlergia: "Information provided by the restaurant. If you have an allergy, please check with the staff.",
    esgotadoTexto: "This dish is sold out for today. Ask the staff about other options.",
    carregando: "Loading the dish…",
    naoEncontrado: "Item not found",
    naoEncontradoTexto: "This item isn't on the menu. It may have been removed or the address is incomplete.",
    verRestaurantes: "See the restaurants",
  },
  dieta: { vegano: "Vegan", vegetariano: "Vegetarian", "sem-gluten": "Gluten-free", "sem-lactose": "Lactose-free" },
  alergeno: {
    gluten: "Gluten", leite: "Milk", ovo: "Egg", amendoim: "Peanuts",
    castanhas: "Tree nuts", soja: "Soy", peixe: "Fish", crustaceos: "Shellfish",
  },
  visualizador: {
    verNaMesa: "See it on my table",
    preparando: "Preparing the dish…",
    abreCamera: "Opens the camera and shows the dish at actual size",
    palco: (prato) => `${prato} in 3D`,
    modeloDe: (prato) => `3D model of ${prato}`,
    girar: "Rotate in 3D",
    preparando3d: "Preparing the dish in 3D",
    preparandoPercentual: (percentual) => `Preparing the dish in 3D… ${percentual}%`,
    dicaGesto: "Drag to rotate · pinch to zoom",
    erroTitulo: "Couldn't load the 3D view",
    erroTexto: "It may be the connection. The photo and measurements are still here.",
    erroLentoTexto: "The connection is slow and the 3D view stopped loading. The photo and measurements are still here.",
    semInternetTitulo: "You are offline",
    semInternetTexto: "The 3D view loads by itself when the connection is back. The photo and measurements are still here.",
    tentarDeNovo: "Try again",
    arFalhouTitulo: "Couldn't open the camera",
    arFalhouTexto: "Rotate the dish here with your finger. You can try again later.",
    arIndisponivelTitulo: "This device can't open the camera in 3D",
    arIndisponivelTexto: "No problem: rotate the dish here with your finger and see the actual size below.",
    folhaTitulo: "See the dish on your table",
    passos: [
      { titulo: "1. Allow the camera", texto: "Your phone will ask. It's only used to show the dish." },
      { titulo: "2. Point at the table", texto: "Move your phone slowly until the marker appears." },
      { titulo: "3. Tap to place the dish", texto: "It appears at actual size. Walk around to see it." },
    ],
    abrirCamera: "Open the camera",
    agoraNao: "Not now",
  },
  avaliacao: {
    linha1: "Review",
    linha2: "on Google",
    titulo: "Review us on Google",
    qr: "QR code for our Google review page",
    instrucao: "Point another phone's camera at the code, or tap the button to open the review page.",
    abrir: "Open Google review",
    novaAba: " (opens in a new tab)",
    fechar: "Close",
  },
  compartilhar: { botao: "Share", copiado: "Link copied", falhou: "Couldn't copy. Copy the address below." },
  mesa: {
    etiqueta: (mesa) => `Table ${mesa}`,
    chamar: "Call",
    garcom: "waiter",
    chamarGarcom: "Call waiter",
    aguarde: (segundos) => `Wait ${segundos}s`,
    aguardeRotulo: (segundos) => `Wait ${segundos}s to call the waiter again`,
    atendimento: (mesa) => `Service for table ${mesa}`,
    motivos: { garcom: "Call the waiter", conta: "Ask for the bill" },
    avisos: { enviado: "The staff has been notified.", aberto: "The staff already has this request.", aguarde: "Please wait before making another request." },
    erros: { indisponivel: "Requests are unavailable for this table.", falhou: "Couldn't send. Please try again." },
    fechar: "Close",
  },
};

/** Espanhol. */
const ES: Dicionario = {
  idioma: { rotulo: "Idioma" },
  cardapio: {
    titulo: (restaurante) => `Menú — ${restaurante}`,
    buscar: "Buscar plato o bebida",
    limparBusca: "Borrar búsqueda",
    encontrados: (total) => `${total} ${total === 1 ? "producto encontrado" : "productos encontrados"}`,
    em3d: "En 3D",
    dietas: "Dietas",
    categorias: "Categorías",
    seloEm3d: "Disponible en 3D",
    esgotado: "Agotado hoy",
    carregando: "Cargando el menú…",
    destaques: "Destacados",
    maisDietas: (quantidade) => `${quantidade} ${quantidade === 1 ? "dieta" : "dietas"} más`,
    emPreparacao: "Menú en preparación. Vuelve pronto.",
    nenhumParaDietas: "Ningún plato para las dietas seleccionadas",
    nenhumComBusca: (busca) => `Ningún plato con “${busca}”`,
    nenhumComBuscaEDietas: (busca) => `Ningún plato con “${busca}” en las dietas seleccionadas`,
    nenhumEm3d: "Ningún plato en 3D",
    dicaDietas: "Cambia los filtros o mira el menú completo.",
    dicaBusca: "Revisa la escritura o mira el menú completo.",
    dicaBuscaEDietas: "Revisa la escritura, cambia los filtros o mira el menú completo.",
    dicaCompleto: "Mira el menú completo.",
    verCompleto: "Ver menú completo",
  },
  produto: {
    cardapio: "Menú",
    voltarAoCardapio: "Volver al menú",
    imagemIlustrativa: "Imagen ilustrativa",
    pratoEm3d: "Plato en 3D",
    tamanhoReal: "Tamaño real del plato",
    medidas: { largura: "Ancho", profundidade: "Profundidad", altura: "Alto" },
    escala: {
      pendente: "Escala aún en revisión",
      "validada-arquivo": "Escala verificada en el archivo 3D",
      "validada-aparelho": "Escala verificada en un celular con el plato real",
      reprovada: "Escala rechazada",
    },
    demonstrativo: "Modelo de demostración: muestra cómo se ve un alimento en la mesa, pero no reproduce el plato servido.",
    aproximado: "3D aproximado, hecho a partir de una foto del plato: el volumen de la comida puede variar respecto al plato servido.",
    credito: "Crédito:",
    dietasEAlergenicos: "Dietas y alérgenos",
    dietas: "Dietas",
    dietasNaoInformadas: "No informadas",
    contem: "Contiene",
    alergenicosNaoInformados: "Alérgenos no informados",
    avisoAlergia: "Información del restaurante. En caso de alergia, confirma con el personal.",
    esgotadoTexto: "Este plato se agotó por hoy. Consulta con el personal otras opciones.",
    carregando: "Cargando el plato…",
    naoEncontrado: "Producto no encontrado",
    naoEncontradoTexto: "Este producto no está en el menú. Puede haber salido del menú o la dirección está incompleta.",
    verRestaurantes: "Ver los restaurantes",
  },
  dieta: { vegano: "Vegano", vegetariano: "Vegetariano", "sem-gluten": "Sin gluten", "sem-lactose": "Sin lactosa" },
  alergeno: {
    // DECISÃO: "maní" (América Latina), público mais provável no Brasil que o de "cacahuete".
    gluten: "Gluten", leite: "Leche", ovo: "Huevo", amendoim: "Maní",
    castanhas: "Frutos secos", soja: "Soja", peixe: "Pescado", crustaceos: "Crustáceos",
  },
  visualizador: {
    verNaMesa: "Ver en mi mesa",
    preparando: "Preparando el plato…",
    abreCamera: "Abre la cámara y muestra el plato en tamaño real",
    palco: (prato) => `${prato} en 3D`,
    modeloDe: (prato) => `Modelo 3D de ${prato}`,
    girar: "Girar en 3D",
    preparando3d: "Preparando el plato en 3D",
    preparandoPercentual: (percentual) => `Preparando el plato en 3D… ${percentual}%`,
    dicaGesto: "Arrastra para girar · pellizca para acercar",
    erroTitulo: "No se pudo cargar el 3D",
    erroTexto: "Puede ser la conexión. La foto y las medidas siguen aquí.",
    erroLentoTexto: "La conexión está lenta y el 3D dejó de cargar. La foto y las medidas siguen aquí.",
    semInternetTitulo: "Estás sin internet",
    semInternetTexto: "El 3D se carga solo cuando vuelva la conexión. La foto y las medidas siguen aquí.",
    tentarDeNovo: "Intentar de nuevo",
    arFalhouTitulo: "No se pudo abrir la cámara",
    arFalhouTexto: "Gira el plato aquí con el dedo. Puedes intentarlo de nuevo más tarde.",
    arIndisponivelTitulo: "Este dispositivo no abre la cámara en 3D",
    arIndisponivelTexto: "No pasa nada: gira el plato aquí con el dedo y mira el tamaño real abajo.",
    folhaTitulo: "Ver el plato en tu mesa",
    passos: [
      { titulo: "1. Permite la cámara", texto: "El celular lo pedirá. Es solo para mostrar el plato." },
      { titulo: "2. Apunta a la mesa", texto: "Mueve el celular despacio hasta que aparezca la marca." },
      { titulo: "3. Toca para colocar el plato", texto: "Aparece en tamaño real. Camina alrededor para verlo." },
    ],
    abrirCamera: "Abrir la cámara",
    agoraNao: "Ahora no",
  },
  avaliacao: {
    linha1: "Califica",
    linha2: "en Google",
    titulo: "Califícanos en Google",
    qr: "Código QR de la página de reseñas en Google",
    instrucao: "Apunta la cámara de otro celular al código, o toca el botón para abrir la página de reseñas.",
    abrir: "Abrir reseña en Google",
    novaAba: " (se abre en una pestaña nueva)",
    fechar: "Cerrar",
  },
  compartilhar: { botao: "Compartir", copiado: "Enlace copiado", falhou: "No se pudo copiar. Copia la dirección de abajo." },
  mesa: {
    etiqueta: (mesa) => `Mesa ${mesa}`,
    chamar: "Llamar al",
    garcom: "mesero",
    chamarGarcom: "Llamar al mesero",
    aguarde: (segundos) => `Espera ${segundos}s`,
    aguardeRotulo: (segundos) => `Espera ${segundos}s para llamar al mesero de nuevo`,
    atendimento: (mesa) => `Atención de la mesa ${mesa}`,
    motivos: { garcom: "Llamar al mesero", conta: "Pedir la cuenta" },
    avisos: { enviado: "El personal fue avisado.", aberto: "El personal ya tiene este pedido.", aguarde: "Espera antes de hacer otro pedido." },
    erros: { indisponivel: "Los pedidos no están disponibles para esta mesa.", falhou: "No se pudo enviar. Inténtalo de nuevo." },
    fechar: "Cerrar",
  },
};

/** Dicionário de cada idioma. */
export const DICIONARIOS: Record<Idioma, Dicionario> = { pt: PT, en: EN, es: ES };
