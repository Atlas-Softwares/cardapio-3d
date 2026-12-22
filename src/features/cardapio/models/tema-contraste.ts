// Derivação das cores da marca com contraste garantido (docs/DESIGN.md, seção 3.3).
// O restaurante escolhe só 4 cores (primária, secundária, fundo e texto); as outras
// variáveis --marca-* saem daqui, calculadas para continuarem legíveis em qualquer marca.

import type { TemaRestaurante } from "./restaurante";

/** Formato aceito para as cores do tema: `#rrggbb`. */
const COR_HEX = /^#[0-9a-f]{6}$/i;

/**
 * Devolve a cor se ela estiver no formato `#rrggbb`; senão, a cor padrão.
 * Evita que um valor estranho (vindo do painel) quebre o CSS da página.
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

/** Contraste mínimo de texto normal (WCAG 2.2 AA, critério 1.4.3). */
export const CONTRASTE_TEXTO = 4.5;

/** Contraste mínimo do limite de um controle, como borda de campo (WCAG 2.2, critério 1.4.11). */
export const CONTRASTE_COMPONENTE = 3;

/** Todas as cores da marca já derivadas, prontas para virar variáveis CSS. */
export type TemaDerivado = TemaRestaurante & {
  /** Texto e ícones sobre a cor primária (preto ou branco). */
  sobrePrimaria: string;
  /** Texto e ícones sobre a cor secundária (preto ou branco). */
  sobreSecundaria: string;
  /** Fundo de cartões e barras (branco em fundo claro; um pouco mais claro que o fundo escuro). */
  superficie: string;
  /** Fundo sutil de blocos (medidas, foto vazia, chips). */
  superficie2: string;
  /** Texto secundário com contraste ≥ 4,5:1 sobre o fundo e a superfície 2. */
  textoSuave: string;
  /** Borda decorativa de cartões (não precisa de 3:1). */
  borda: string;
  /** Borda de campos e botões secundários, com contraste ≥ 3:1 sobre a superfície. */
  bordaCampo: string;
  /** Contorno de foco do teclado, com contraste ≥ 3:1 sobre o fundo. */
  foco: string;
};

/** Converte `#rrggbb` em canais RGB de 0 a 255. */
function paraRgb(cor: string): [number, number, number] {
  const valor = normalizarCor(cor, "#000000").slice(1);
  return [0, 2, 4].map((i) => parseInt(valor.slice(i, i + 2), 16)) as [number, number, number];
}

/** Converte canais RGB de 0 a 255 em `#rrggbb`. */
function paraHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** Razão de contraste WCAG entre duas cores (de 1 a 21). */
export function razaoDeContraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Mistura duas cores no espaço sRGB: `peso` é quanto da cor `a` entra (0 a 1).
 * DECISÃO: mistura em sRGB (não oklab) para ser simples e previsível; a garantia de
 * contraste vem da verificação abaixo, não do espaço de cor.
 */
export function misturar(a: string, b: string, peso: number): string {
  const [ra, ga, ba] = paraRgb(a);
  const [rb, gb, bb] = paraRgb(b);
  const p = Math.min(1, Math.max(0, peso));
  return paraHex([ra * p + rb * (1 - p), ga * p + gb * (1 - p), ba * p + bb * (1 - p)]);
}

/**
 * Procura a mistura de `cor` com `base` mais próxima da base (mais suave) que ainda
 * tenha `alvo` de contraste contra todos os `fundos`. Começa com 30% de `cor` e vai
 * aumentando; se nada passar, devolve a própria `cor`.
 */
function misturaComContraste(cor: string, base: string, fundos: string[], alvo: number): string {
  for (let peso = 0.3; peso <= 1.0001; peso += 0.02) {
    const candidata = misturar(cor, base, peso);
    if (fundos.every((fundo) => razaoDeContraste(candidata, fundo) >= alvo)) return candidata;
  }
  return cor;
}

/** Diz se o fundo é claro (luminância acima do meio-termo entre preto e branco). */
function fundoClaro(fundo: string): boolean {
  return luminancia(fundo) > 0.18;
}

/**
 * Deriva todas as cores da marca a partir das 4 escolhidas pelo restaurante
 * (já validadas em `#rrggbb`; ver `variaveisDoTema` em restaurante.ts).
 * - Texto sobre primária/secundária: preto ou branco, o de maior contraste. Isso sempre
 *   dá pelo menos 4,58:1, então a primária nunca precisa ser ajustada.
 * - O texto principal não é alterado: o painel avisa quando ele fica abaixo de 4,5:1.
 */
export function derivarTema(tema: TemaRestaurante): TemaDerivado {
  const { primaria, secundaria, fundo, texto } = tema;

  const claro = fundoClaro(fundo);
  // Fundo claro: cartões brancos e blocos 6% mais escuros. Fundo escuro: cartões 6% mais
  // claros e blocos 11% (um degrau acima do cartão, para se distinguirem).
  const superficie = claro ? "#ffffff" : misturar(texto, fundo, 0.06);
  const superficie2 = misturar(texto, fundo, claro ? 0.06 : 0.11);
  // Referência legível para o texto suave e as bordas: o próprio texto, se tiver contraste;
  // senão, preto ou branco (evita derivar um texto suave ilegível de um tema ruim).
  const referencia = razaoDeContraste(texto, fundo) >= CONTRASTE_TEXTO ? texto : corDeContraste(fundo);

  return {
    primaria,
    secundaria,
    fundo,
    texto,
    sobrePrimaria: corDeContraste(primaria),
    sobreSecundaria: corDeContraste(secundaria),
    superficie,
    superficie2,
    textoSuave: misturaComContraste(referencia, fundo, [fundo, superficie, superficie2], CONTRASTE_TEXTO),
    borda: misturar(texto, fundo, 0.12),
    bordaCampo: misturaComContraste(referencia, superficie, [superficie, fundo], CONTRASTE_COMPONENTE),
    foco: razaoDeContraste(primaria, fundo) >= CONTRASTE_COMPONENTE ? primaria : referencia,
  };
}
