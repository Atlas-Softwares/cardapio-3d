// Restaurante e tema white-label. Cada restaurante traz a própria identidade
// (cores, logo, nome); o código é o mesmo para todos.

/** Cores da marca, em hexadecimal `#rrggbb`. Viram as variáveis CSS `--marca-*` de globals.css. */
export type TemaRestaurante = {
  /** Cor principal (cabeçalho, destaques). */
  primaria: string;
  /** Cor de apoio (selos, detalhes). */
  secundaria: string;
  /** Cor de fundo da página. */
  fundo: string;
  /** Cor do texto sobre o fundo. */
  texto: string;
};

/** Restaurante que publica um cardápio. */
export type Restaurante = {
  /** Identificador na URL (ex.: "demo" → /demo). Único entre os restaurantes. */
  slug: string;
  /** Nome exibido no cabeçalho. */
  nome: string;
  /** Frase curta sobre o restaurante (descrição da página e prévia ao compartilhar o link). */
  descricao?: string;
  /** URL do logo (arquivo do próprio restaurante, em /modelos/<slug>/). */
  logo: string;
  /** Cores da marca. */
  tema: TemaRestaurante;
  /** Link de avaliação no Google; sem ele o QR Code não aparece. */
  avaliacaoGoogleUrl?: string;
};

/**
 * Slugs que nunca podem ser de restaurante, porque são rotas ou pastas do próprio
 * sistema: /painel (admin do restaurante), /plataforma (admin da Atlas), /prova-ar,
 * /arquivos (arquivos enviados), /modelos (arquivos públicos de demonstração) e /api.
 * O proxy também usa esta lista para não consultar o banco nessas rotas.
 */
export const SLUGS_RESERVADOS = ["painel", "plataforma", "prova-ar", "arquivos", "modelos", "api"] as const;

/** Diz se o slug é reservado pelo sistema (e por isso não pode ser de um restaurante). */
export function slugReservado(slug: string): boolean {
  return (SLUGS_RESERVADOS as readonly string[]).includes(slug.toLowerCase());
}

/** Tema neutro, igual aos valores padrão de globals.css. Usado quando uma cor é inválida. */
export const TEMA_PADRAO: TemaRestaurante = {
  primaria: "#1f2937",
  secundaria: "#f59e0b",
  fundo: "#fafaf9",
  texto: "#1c1917",
};

/** Formato aceito para as cores do tema: `#rrggbb`. */
const COR_HEX = /^#[0-9a-f]{6}$/i;

/**
 * Devolve a cor se ela estiver no formato `#rrggbb`; senão, a cor padrão.
 * Evita que um valor estranho (vindo do painel, no futuro) quebre o CSS da página.
 */
export function normalizarCor(cor: string | undefined, padrao: string): string {
  return cor && COR_HEX.test(cor) ? cor.toLowerCase() : padrao;
}

/** Converte um canal sRGB (0–255) para luminância linear (fórmula da WCAG). */
function canalLinear(canal: number): number {
  const c = canal / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa de uma cor `#rrggbb` (0 = preto, 1 = branco). */
export function luminancia(cor: string): number {
  const valor = normalizarCor(cor, "#000000").slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => canalLinear(parseInt(valor.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Escolhe preto ou branco para o texto sobre uma cor de fundo, o que tiver mais contraste.
 * O tema não traz "cor do texto sobre a primária"; assim qualquer marca fica legível.
 */
export function corDeContraste(fundo: string): "#000000" | "#ffffff" {
  const l = luminancia(fundo);
  const contrasteBranco = 1.05 / (l + 0.05);
  const contrastePreto = (l + 0.05) / 0.05;
  return contrastePreto >= contrasteBranco ? "#000000" : "#ffffff";
}

/** Variáveis CSS aplicadas no layout do restaurante. */
export type VariaveisTema = {
  /** Cor principal. */
  "--marca-primaria": string;
  /** Cor de apoio. */
  "--marca-secundaria": string;
  /** Fundo da página. */
  "--marca-fundo": string;
  /** Texto sobre o fundo. */
  "--marca-texto": string;
  /** Texto sobre a cor principal (preto ou branco, calculado). */
  "--marca-sobre-primaria": string;
  /** Texto sobre a cor de apoio (preto ou branco, calculado). */
  "--marca-sobre-secundaria": string;
};

/** Converte o tema do restaurante nas variáveis `--marca-*`, com cores validadas. */
export function variaveisDoTema(tema: Partial<TemaRestaurante>): VariaveisTema {
  const primaria = normalizarCor(tema.primaria, TEMA_PADRAO.primaria);
  const secundaria = normalizarCor(tema.secundaria, TEMA_PADRAO.secundaria);
  return {
    "--marca-primaria": primaria,
    "--marca-secundaria": secundaria,
    "--marca-fundo": normalizarCor(tema.fundo, TEMA_PADRAO.fundo),
    "--marca-texto": normalizarCor(tema.texto, TEMA_PADRAO.texto),
    "--marca-sobre-primaria": corDeContraste(primaria),
    "--marca-sobre-secundaria": corDeContraste(secundaria),
  };
}
