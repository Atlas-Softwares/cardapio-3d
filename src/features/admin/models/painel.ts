import type { Categoria } from "@/features/cardapio/models/categoria";
import type { Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import type { DimensoesFisicas } from "@/shared/types/modelo-3d";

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

/** Gera o slug inicial de um item a partir do nome. */
export function slugDoNome(nome: string): string {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Alteração dos arquivos e opções do modelo no cadastro de produto. */
type EdicaoModeloPainel = {
  /** Indica se a ficha mantém um modelo. */
  presente: boolean;
  /** GLB selecionado para upload. */
  glb?: File;
  /** USDZ selecionado para upload. */
  usdz?: File;
  /** Conserva o USDZ cadastrado sem substituir o arquivo. */
  manterUsdz?: boolean;
  /** Pede para mostrar AR quando a validação do servidor permitir. */
  arHabilitado?: boolean;
  /** Confirmação manual da experiência física. */
  confirmarAparelho?: boolean;
};

/** Operações aceitas pela ação do painel do restaurante ativo. */
export type EdicaoPainel =
  | { tipo: "identidade"; valor: Restaurante; logo?: File }
  | { tipo: "categoria"; id?: string; nome: string }
  | { tipo: "excluir-categoria"; id: string }
  | { tipo: "ordenar-categoria"; id: string; sentido: -1 | 1 }
  | { tipo: "produto"; id?: string; valor: Omit<ProdutoPainel, "id" | "modelo">; foto?: File; modelo?: EdicaoModeloPainel }
  | { tipo: "excluir-produto"; id: string };
