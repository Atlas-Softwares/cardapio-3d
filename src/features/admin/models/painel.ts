import type { Categoria } from "@/features/cardapio/models/categoria";
import type { Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import type { DimensoesFisicas } from "@/shared/types/modelo-3d";

/** Identidade administrativa derivada da sessão. */
export type UsuarioPainel = {
  /** Restaurante que a conta pode gerenciar. */
  restauranteSlug: string;
};

/** Produto no painel, incluindo as medidas que existem independentemente do modelo. */
export type ProdutoPainel = Produto & {
  /** Ausente quando o produto original ainda não tem medidas cadastradas. */
  dimensoes?: DimensoesFisicas;
};

/** Dados de trabalho de um único restaurante no painel. */
export type DadosPainel = {
  /** Identidade pública usada como base da prévia. */
  restaurante: Restaurante;
  /** Categorias na ordem do cardápio. */
  categorias: Categoria[];
  /** Produtos do restaurante. */
  produtos: ProdutoPainel[];
};

/** Confere a associação da sessão com o restaurante solicitado. */
export function podeGerenciar(usuario: UsuarioPainel | null, restauranteSlug: string): boolean {
  return Boolean(restauranteSlug && restauranteSlug !== "painel" && usuario?.restauranteSlug === restauranteSlug);
}

/** Interrompe a operação se a sessão pertencer a outro restaurante. */
export function exigirAcesso(usuario: UsuarioPainel | null, restauranteSlug: string) {
  if (!podeGerenciar(usuario, restauranteSlug)) throw new Error("Acesso negado a este restaurante.");
}

/** Gera o slug inicial de um item a partir do nome. */
export function slugDoNome(nome: string): string {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Cria um identificador local também em navegadores acessados por HTTP na rede de teste. */
export function criarIdLocal(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (parte) => parte.toString(16).padStart(8, "0")).join("");
}

/** Reconhece um caminho de arquivo estático do restaurante, sem saltos de diretório. */
export function arquivoDoRestaurante(url: string | undefined, slug: string): boolean {
  const prefixo = `/modelos/${slug}/`;
  if (!url?.startsWith(prefixo)) return false;
  return url.slice(prefixo.length).split("/").every((parte) =>
    /^[a-z0-9._-]+$/i.test(parte) && parte !== "." && parte !== "..");
}
