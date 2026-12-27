// Contrato compartilhado entre o cardápio, o visualizador 3D/AR, o preparo
// dos arquivos e o painel. Mudanças aqui passam pelo maestro.

/** Medidas físicas reais do prato servido (recipiente + porção), em centímetros. */
export type DimensoesFisicas = {
  /** Largura (eixo X), em cm. */
  larguraCm: number;
  /** Profundidade (eixo Z), em cm. */
  profundidadeCm: number;
  /** Altura (eixo Y, da mesa ao topo), em cm. */
  alturaCm: number;
};

/**
 * O que se lê de um GLB: as medidas e, se for o caso, que ele veio do "Criar 3D com uma foto"
 * do painel (uma aproximação). Guardado no banco junto às medidas do arquivo (`medidas_arquivo`).
 */
export type LeituraArquivo = DimensoesFisicas & {
  /** Presente (true) só quando o GLB foi gerado a partir de uma foto. */
  pratoDaFoto?: true;
};

/**
 * Situação da conferência de escala do arquivo publicado:
 * - "pendente": ainda não medido;
 * - "validada-arquivo": o GLB (e o USDZ, se houver) medem o cadastrado, dentro da tolerância;
 * - "validada-aparelho": conferida também com um prato físico em um celular real;
 * - "reprovada": o arquivo não bate com as medidas cadastradas.
 */
export type ValidacaoEscala = "pendente" | "validada-arquivo" | "validada-aparelho" | "reprovada";

/** Origem do arquivo 3D (o fluxo aceita as três; ver docs/ESCOPO.md, item 4). */
export type OrigemModelo = "fotogrametria" | "modelagem" | "restaurante" | "demonstrativo";

/** Modelo 3D publicado de um produto. */
export type Modelo3D = {
  /** URL do GLB (visualizador na página, WebXR e Scene Viewer). */
  glbUrl: string;
  /** URL do USDZ para o Quick Look do iPhone; sem ele o model-viewer gera um a partir do GLB. */
  usdzUrl?: string;
  /** Imagem mostrada antes do modelo carregar (foto de capa ou render). */
  posterUrl: string;
  /** Medidas reais que o arquivo deve representar. */
  dimensoes: DimensoesFisicas;
  /** Estado da conferência de escala. */
  validacaoEscala: ValidacaoEscala;
  /** Liga ou desliga o botão "Ver na minha mesa" para este produto. */
  arHabilitado: boolean;
  /** De onde veio o arquivo. */
  origem: OrigemModelo;
  /** Crédito e licença (obrigatório para modelos de terceiros/demonstrativos). */
  credito?: string;
  /** Medidas do GLB salvo, lidas pelo servidor no envio. Só no painel (o cardápio não usa). */
  medidasArquivo?: LeituraArquivo;
  /** O modelo veio do "Criar 3D com uma foto" (uma aproximação). No cardápio, só vale com o selo ligado (selo-aproximado.ts). */
  pratoDaFoto?: boolean;
};
