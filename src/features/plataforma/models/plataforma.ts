import { SLUGS_RESERVADOS, type TemaRestaurante } from "@/features/cardapio/models/restaurante";

/** Dados que a plataforma precisa para listar restaurantes. */
export type RestaurantePlataforma = {
  /** Identificador nas operações administrativas. */
  id: string;
  /** Página pública do restaurante. */
  slug: string;
  /** Nome da marca exibida ao cliente. */
  nome: string;
  /** Indica se o cardápio está visível. */
  publicado: boolean;
};

/** Resultado de uma operação sem credenciais. */
export type EstadoFormulario = {
  /** Mensagem de operação concluída. */
  sucesso?: string;
  /** Mensagem a exibir no formulário. */
  erro?: string;
};

/** Endereços que não podem virar restaurante (rotas do sistema). */
const reservados = new Set([...SLUGS_RESERVADOS, "plataforma", "arquivos"]);
/** Campos de cor do cadastro, com o rótulo exibido na tela. */
export const CAMPOS_TEMA = [
  ["primaria", "Primária"], ["secundaria", "Secundária"], ["fundo", "Fundo"], ["texto", "Texto"],
] as const;

/** Valida e normaliza o endereço público digitado no cadastro. */
export function validarSlugRestaurante(entrada: string): string {
  const slug = entrada.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    throw new Error("Use até 80 letras sem acento, números ou hífens entre palavras no endereço.");
  }
  if (reservados.has(slug)) throw new Error("Este endereço é reservado.");
  return slug;
}

/** Lê as quatro cores escolhidas e exige o formato de seis dígitos. */
export function lerTemaInicial(dados: FormData): TemaRestaurante {
  const tema = {
    primaria: String(dados.get("primaria")),
    secundaria: String(dados.get("secundaria")),
    fundo: String(dados.get("fundo")),
    texto: String(dados.get("texto")),
  };
  if (CAMPOS_TEMA.some(([campo]) => !/^#[a-f0-9]{6}$/i.test(tema[campo]))) {
    throw new Error("Escolha uma cor para cada campo do tema.");
  }
  return tema;
}
