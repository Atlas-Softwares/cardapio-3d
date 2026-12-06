import type { Categoria } from "@/features/cardapio/models/categoria";
import type { Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import type { DimensoesFisicas } from "@/shared/types/modelo-3d";
import type { Traducoes } from "@/features/idiomas/models/idiomas";

/** Produto no painel, incluindo as medidas que existem independentemente do modelo. */
export type ProdutoPainel = Produto & {
  /** Esgotado no dia de hoje (Brasília), calculado no servidor ao ler o painel. */
  esgotadoHoje?: boolean;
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

/** Gera o slug inicial de um item a partir do nome. */
export function slugDoNome(nome: string): string {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Normaliza o nome da categoria e mantém o limite do cadastro. */
export function validarNomeCategoria(entrada: string): string {
  const nome = entrada.trim();
  if (!nome || nome.length > 80) throw new Error("Informe um nome válido para a categoria.");
  return nome;
}

/** Normaliza os campos obrigatórios da ficha do produto. */
export function validarTextosProduto(entrada: Pick<ProdutoPainel, "nome" | "descricao">) {
  const nome = entrada.nome.trim();
  const descricao = entrada.descricao.trim();
  if (!nome || !descricao || nome.length > 100 || descricao.length > 1000) {
    throw new Error("Informe nome e descrição válidos.");
  }
  return { nome, descricao };
}

/** Normaliza o nome exibido do restaurante no painel. */
export function validarNomeRestaurante(entrada: string): string {
  const nome = entrada.trim();
  if (!nome || nome.length > 100) throw new Error("Informe um nome de até 100 caracteres.");
  return nome;
}

/** Alteração dos arquivos e opções do modelo no cadastro de produto. */
type EdicaoModeloPainel<A = File> = {
  /** Indica se a ficha mantém um modelo. */
  presente: boolean;
  /** GLB selecionado para upload. */
  glb?: A;
  /** USDZ selecionado para upload. */
  usdz?: A;
  /** Conserva o USDZ cadastrado sem substituir o arquivo. */
  manterUsdz?: boolean;
  /** Pede para mostrar AR quando a validação do servidor permitir. */
  arHabilitado?: boolean;
  /** Confirmação manual da experiência física. */
  confirmarAparelho?: boolean;
};

/**
 * Operações aceitas pela ação do painel do restaurante ativo. `A` é File no navegador e
 * vira ArquivoTemporario quando o arquivo foi enviado direto ao Vercel Blob.
 */
export type EdicaoPainel<A = File> =
  | { tipo: "identidade"; valor: Restaurante; logo?: A }
  | { tipo: "categoria"; id?: string; nome: string; traducoes?: Traducoes }
  | { tipo: "excluir-categoria"; id: string }
  | { tipo: "ordenar-categoria"; id: string; sentido: -1 | 1 }
  | { tipo: "produto"; id?: string; valor: Omit<ProdutoPainel, "id" | "modelo">; foto?: A; modelo?: EdicaoModeloPainel<A> }
  | { tipo: "excluir-produto"; id: string }
  | { tipo: "esgotado"; id: string; esgotado: boolean }
  | { tipo: "destaque"; id: string; destaque: boolean };
