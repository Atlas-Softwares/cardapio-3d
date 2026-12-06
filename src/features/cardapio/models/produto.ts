// Produto do cardápio, com foto e, opcionalmente, modelo 3D para AR.
import type { DimensoesFisicas, Modelo3D, ValidacaoEscala } from "@/shared/types/modelo-3d";
import type { Traducoes } from "@/features/idiomas/models/idiomas";
import type { Alergeno, Dieta } from "./alimentacao";

/** Foto de capa do produto. */
export type FotoProduto = {
  /** URL da imagem (arquivo do próprio restaurante, em /modelos/<slug>/). */
  url: string;
  /** Texto alternativo para leitores de tela. */
  descricao: string;
  /** true quando é ilustração ou imagem de exemplo, não foto real do prato. */
  ilustrativa: boolean;
};

/** Produto de um restaurante. */
export type Produto = {
  /** Dietas declaradas pelo restaurante. Ausente em cadastros antigos. */
  dietas?: Dieta[];
  /** Alergênicos declarados pelo restaurante. Ausência indica falta de informação. */
  alergenos?: Alergeno[];
  /** Identificador único. */
  id: string;
  /** Restaurante dono do produto (isolamento entre restaurantes). */
  restauranteSlug: string;
  /** Identificador na URL (ex.: /demo/abacate-demonstrativo). Único dentro do restaurante. */
  slug: string;
  /** Slug da categoria a que pertence. */
  categoriaSlug: string;
  /** Nome exibido. */
  nome: string;
  /** Descrição exibida na página do produto. */
  descricao: string;
  /** Nome e descrição em inglês e espanhol, quando o restaurante traduziu. */
  traducoes?: Traducoes;
  /** Preço em centavos (2590 = R$ 25,90). */
  precoCentavos: number;
  /** Foto de capa; todo produto tem uma, com ou sem modelo 3D. */
  foto: FotoProduto;
  /** Modelo 3D publicado; ausente nos produtos que aparecem só com foto. */
  modelo?: Modelo3D;
  /** Dia (AAAA-MM-DD, Brasília) em que o prato foi marcado como esgotado; ausente se está disponível. */
  esgotadoEm?: string;
  /** Aparece na seção "Destaques" do topo do cardápio. */
  destaque?: boolean;
};

/**
 * Diz se o produto tem um modelo 3D que pode ser mostrado.
 * DECISÃO: escala "pendente" ainda conta como utilizável (o prato de teste
 * existe justamente para ser conferido); "reprovada" não, porque mostraria o
 * prato no tamanho errado. Sem modelo utilizável o produto aparece só com foto.
 */
export function temModeloUtilizavel(produto: Produto): produto is Produto & { modelo: Modelo3D } {
  const modelo = produto.modelo;
  return Boolean(modelo && modelo.glbUrl.trim() !== "" && modelo.validacaoEscala !== "reprovada");
}

/**
 * Diz se o botão de AR pode aparecer: modelo utilizável e AR ligado no cadastro.
 * Controla o botão "Ver na minha mesa" da página do produto (docs/ESCOPO.md, item 5).
 */
export function temArDisponivel(produto: Produto): boolean {
  return temModeloUtilizavel(produto) && produto.modelo.arHabilitado;
}

/** Formatador de centímetros com até uma casa decimal (ex.: 2,5). */
const formatadorCm = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Formata um valor em centímetros (ex.: 2.5 → "2,5 cm"). */
export function formatarCm(valor: number): string {
  return `${formatadorCm.format(valor)} cm`;
}

/** Resume as medidas físicas como largura × profundidade × altura (ex.: "28 × 28 × 2,5 cm"). */
export function formatarMedidas(dimensoes: DimensoesFisicas): string {
  const { larguraCm, profundidadeCm, alturaCm } = dimensoes;
  return `${[larguraCm, profundidadeCm, alturaCm].map((v) => formatadorCm.format(v)).join(" × ")} cm`;
}

/** Texto para o cliente sobre a conferência de escala, sem prometer o que não foi testado. */
export const TEXTO_VALIDACAO_ESCALA: Record<ValidacaoEscala, string> = {
  pendente: "Escala ainda em conferência",
  "validada-arquivo": "Escala conferida no arquivo 3D",
  "validada-aparelho": "Escala conferida em celular com prato real",
  reprovada: "Escala reprovada",
};
