// Idiomas do cardápio público e traduções cadastradas pelo restaurante.
// O português é o idioma do cadastro; inglês e espanhol são opcionais, ligados no painel.

/** Idiomas que o cardápio sabe mostrar, com o português primeiro. */
export const IDIOMAS = ["pt", "en", "es"] as const;

/** Um idioma do cardápio. */
export type Idioma = (typeof IDIOMAS)[number];

/** Idiomas que o restaurante pode ligar além do português. */
export const IDIOMAS_EXTRAS = ["en", "es"] as const;

/**
 * Chave geral dos idiomas extras.
 * DECISÃO (usuário, 06/12): o MVP sai só em português. Com false, o cardápio ignora ?lang=, a aba
 * e o navegador, o seletor some e o painel esconde a configuração e os campos de tradução.
 * Reversível: dicionário, traduções e colunas do banco continuam; basta voltar para true.
 */
export const IDIOMAS_LIGADOS = false;

/** Inglês ou espanhol. */
export type IdiomaExtra = (typeof IDIOMAS_EXTRAS)[number];

/** Nome de cada idioma escrito nele mesmo, como aparece no seletor. */
export const NOMES_IDIOMA: Record<Idioma, string> = { pt: "Português", en: "English", es: "Español" };

/** Nome de cada idioma extra em português, para o painel. */
export const NOMES_IDIOMA_PAINEL: Record<IdiomaExtra, string> = { en: "Inglês", es: "Espanhol" };

/** Valor do atributo `lang` do HTML em cada idioma. */
export const LANG_HTML: Record<Idioma, string> = { pt: "pt-BR", en: "en", es: "es" };

/** Chave da aba onde fica o idioma escolhido. */
export const CHAVE_IDIOMA_ABA = "cardapio:idioma";

/** Texto traduzido de um item; campo ausente cai no português. */
export type TextoTraduzido = {
  /** Nome no idioma. */
  nome?: string;
  /** Descrição no idioma. */
  descricao?: string;
};

/** Traduções de um produto ou categoria, por idioma extra. */
export type Traducoes = Partial<Record<IdiomaExtra, TextoTraduzido>>;

/** Diz se o valor é um dos idiomas do cardápio. */
export function ehIdioma(valor: unknown): valor is Idioma {
  return typeof valor === "string" && (IDIOMAS as readonly string[]).includes(valor);
}

/** Diz se o valor é inglês ou espanhol. */
export function ehIdiomaExtra(valor: unknown): valor is IdiomaExtra {
  return typeof valor === "string" && (IDIOMAS_EXTRAS as readonly string[]).includes(valor);
}

/** Lê um idioma da URL ou da aba (aceita maiúsculas); qualquer outro valor vira null. */
export function lerIdioma(valor: string | null | undefined): Idioma | null {
  const normalizado = valor?.trim().toLowerCase();
  return ehIdioma(normalizado) ? normalizado : null;
}

/** Idioma de uma preferência do navegador (ex.: "en-US" → "en", "pt-BR" → "pt"). */
function idiomaDaPreferencia(preferencia: string): Idioma | null {
  return lerIdioma(preferencia.split("-")[0]);
}

/** De onde vem a escolha do idioma, em ordem de prioridade. */
export type FontesIdioma = {
  /** Valor de `?lang=` na URL. */
  parametro?: string | null;
  /** Idioma guardado na aba. */
  guardado?: string | null;
  /** Preferências do navegador (`navigator.languages`), a mesma fonte do Accept-Language. */
  preferidos?: readonly string[];
  /** Idiomas extras ligados pelo restaurante. */
  habilitados: readonly IdiomaExtra[];
};

/**
 * Escolhe o idioma do cardápio: `?lang` > aba > preferência do navegador > português.
 * Idioma não ligado pelo restaurante é ignorado e cai na fonte seguinte.
 * DECISÃO: a sugestão inicial usa `navigator.languages`, a mesma lista que o navegador manda
 * no Accept-Language; ler o cabeçalho no servidor deixaria a página dinâmica (sem pré-render).
 */
export function escolherIdioma({ parametro, guardado, preferidos = [], habilitados }: FontesIdioma): Idioma {
  /** Aceita português sempre e os extras só se ligados. */
  const valido = (idioma: Idioma | null): idioma is Idioma =>
    idioma === "pt" || (idioma !== null && habilitados.includes(idioma));
  const daUrl = lerIdioma(parametro);
  if (valido(daUrl)) return daUrl;
  const daAba = lerIdioma(guardado);
  if (valido(daAba)) return daAba;
  for (const preferencia of preferidos) {
    const idioma = idiomaDaPreferencia(preferencia);
    if (idioma === "pt") return "pt";
    if (valido(idioma)) return idioma;
  }
  return "pt";
}

/** Idiomas extras que valem agora: os ligados pelo restaurante, ou nenhum com IDIOMAS_LIGADOS desligado. */
export function idiomasAtivos(ligados: readonly IdiomaExtra[] | undefined, chave: boolean = IDIOMAS_LIGADOS): IdiomaExtra[] {
  return chave ? [...(ligados ?? [])] : [];
}

/** Texto de um campo no idioma; sem tradução (ou em português) devolve o original. */
export function traduzirCampo(original: string, traducoes: Traducoes | undefined, idioma: Idioma, campo: keyof TextoTraduzido): string {
  if (idioma === "pt") return original;
  const traduzido = traducoes?.[idioma]?.[campo]?.trim();
  return traduzido || original;
}

/** Limites de tamanho dos campos traduzidos, iguais aos do português. */
export type LimitesTraducao = {
  /** Máximo de caracteres do nome. */
  nome: number;
  /** Máximo de caracteres da descrição; ausente quando o item não tem descrição. */
  descricao?: number;
};

/**
 * Normaliza as traduções vindas do painel: só idiomas extras, só textos, sem espaços nas pontas,
 * campos vazios removidos. Lança erro se algum texto passar do limite.
 */
export function validarTraducoes(entrada: unknown, limites: LimitesTraducao): Traducoes {
  if (entrada === undefined || entrada === null) return {};
  if (typeof entrada !== "object" || Array.isArray(entrada)) throw new Error("Traduções inválidas.");
  const resultado: Traducoes = {};
  for (const [idioma, valor] of Object.entries(entrada)) {
    if (!ehIdiomaExtra(idioma)) throw new Error("Idioma de tradução inválido.");
    if (valor === undefined || valor === null) continue;
    if (typeof valor !== "object" || Array.isArray(valor)) throw new Error("Traduções inválidas.");
    const texto: TextoTraduzido = {};
    for (const campo of ["nome", "descricao"] as const) {
      const bruto = (valor as Record<string, unknown>)[campo];
      if (bruto === undefined || bruto === null) continue;
      if (typeof bruto !== "string") throw new Error("Traduções inválidas.");
      const limpo = bruto.trim();
      if (!limpo) continue;
      const limite = limites[campo];
      if (limite === undefined) throw new Error("Este item não tem descrição para traduzir.");
      if (limpo.length > limite) throw new Error(`A tradução passou de ${limite} caracteres.`);
      texto[campo] = limpo;
    }
    if (texto.nome || texto.descricao) resultado[idioma] = texto;
  }
  return resultado;
}

/** Normaliza a lista de idiomas ligados pelo restaurante (sem repetição, na ordem fixa). */
export function validarIdiomasHabilitados(entrada: unknown): IdiomaExtra[] {
  if (entrada === undefined || entrada === null) return [];
  if (!Array.isArray(entrada) || !entrada.every(ehIdiomaExtra)) throw new Error("Idioma inválido.");
  return IDIOMAS_EXTRAS.filter((idioma) => entrada.includes(idioma));
}
