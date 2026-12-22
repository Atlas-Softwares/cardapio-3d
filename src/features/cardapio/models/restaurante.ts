// Restaurante e tema white-label. Cada restaurante traz a própria identidade
// (cores, logo, nome); o código é o mesmo para todos.

import type { IdiomaExtra } from "@/features/idiomas/models/idiomas";
import type { HorarioSemana } from "../../horario/models/horario";
import { derivarTema, normalizarCor } from "./tema-contraste";

// As funções de cor moram em tema-contraste.ts; reexportadas aqui para quem já as importava.
export { corDeContraste, luminancia, normalizarCor } from "./tema-contraste";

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
  /** Idiomas extras ligados no cardápio (inglês, espanhol); ausente ou vazio = só português. */
  idiomas?: IdiomaExtra[];
  /** Horário de funcionamento (horário de Brasília); ausente ou null = não informado (sem selo). */
  horarios?: HorarioSemana | null;
};

/**
 * Slugs que nunca podem ser de restaurante, porque são rotas ou pastas do próprio
 * sistema: /painel (admin do restaurante), /plataforma (admin da Atlas), /prova-ar,
 * /arquivos (arquivos enviados), /modelos (arquivos públicos de demonstração), /api e /privacidade.
 * O proxy também usa esta lista para não consultar o banco nessas rotas.
 */
export const SLUGS_RESERVADOS = ["painel", "plataforma", "prova-ar", "arquivos", "modelos", "api", "privacidade"] as const;

/** Diz se o slug é reservado pelo sistema (e por isso não pode ser de um restaurante). */
export function slugReservado(slug: string): boolean {
  return (SLUGS_RESERVADOS as readonly string[]).includes(slug.toLowerCase());
}

/**
 * Tema padrão "Pimenta" (feat/visual-mvp), igual aos valores de :root em globals.css.
 * Usado quando uma cor é inválida e nas páginas fora de um restaurante.
 * DECISÃO: branco limpo, tinta café (#2a1a12, 16,7:1) e vermelho-pimenta saturado (5,4:1 com
 * texto branco) no lugar do creme e do terracota do "Brasa", que o usuário achou pastel demais.
 */
export const TEMA_PADRAO: TemaRestaurante = {
  primaria: "#d0211c",
  secundaria: "#ffb703",
  fundo: "#ffffff",
  texto: "#2a1a12",
};

/** Variáveis CSS aplicadas no layout do restaurante (as mesmas de docs/design/tokens.css). */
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
  /** Fundo de cartões e barras. */
  "--marca-superficie": string;
  /** Fundo sutil de blocos. */
  "--marca-superficie-2": string;
  /** Texto secundário (≥ 4,5:1). */
  "--marca-texto-suave": string;
  /** Borda decorativa. */
  "--marca-borda": string;
  /** Borda de campos e botões secundários (≥ 3:1). */
  "--marca-borda-campo": string;
  /** Contorno de foco do teclado (≥ 3:1). */
  "--marca-foco": string;
};

/** Converte o tema do restaurante nas variáveis `--marca-*`, com cores validadas e derivadas. */
export function variaveisDoTema(tema: Partial<TemaRestaurante>): VariaveisTema {
  const d = derivarTema({
    primaria: normalizarCor(tema.primaria, TEMA_PADRAO.primaria),
    secundaria: normalizarCor(tema.secundaria, TEMA_PADRAO.secundaria),
    fundo: normalizarCor(tema.fundo, TEMA_PADRAO.fundo),
    texto: normalizarCor(tema.texto, TEMA_PADRAO.texto),
  });
  return {
    "--marca-primaria": d.primaria,
    "--marca-secundaria": d.secundaria,
    "--marca-fundo": d.fundo,
    "--marca-texto": d.texto,
    "--marca-sobre-primaria": d.sobrePrimaria,
    "--marca-sobre-secundaria": d.sobreSecundaria,
    "--marca-superficie": d.superficie,
    "--marca-superficie-2": d.superficie2,
    "--marca-texto-suave": d.textoSuave,
    "--marca-borda": d.borda,
    "--marca-borda-campo": d.bordaCampo,
    "--marca-foco": d.foco,
  };
}
