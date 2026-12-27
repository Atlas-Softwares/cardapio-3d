// Dados prontos para a página de detalhe do produto.
import type { Modelo3D } from "@/shared/types/modelo-3d";
import type { ProdutoDoEvento } from "@/features/estatisticas/models/evento";
import type { Traducoes } from "@/features/idiomas/models/idiomas";
import type { Alergeno, Dieta } from "../models/alimentacao";

import { formatarPreco } from "../models/preco";
import { mostrarSeloAproximado } from "../models/selo-aproximado";
import {
  formatarCm,
  formatarMedidas,
  TEXTO_VALIDACAO_ESCALA,
  temArDisponivel,
  temModeloUtilizavel,
  type FotoProduto,
  type Produto,
} from "../models/produto";

/** Uma linha da lista de medidas (ex.: "Largura" / "28 cm"). */
export type MedidaViewModel = {
  /** Qual medida é (a tela busca o nome no idioma escolhido). */
  chave: "largura" | "profundidade" | "altura";
  /** Nome da medida em português. */
  rotulo: string;
  /** Valor formatado. */
  valor: string;
};

/** Parte 3D da página; só existe quando o produto tem modelo utilizável. */
export type ModeloProdutoViewModel = {
  /** Modelo completo, para o componente Visualizador3D. */
  modelo: Modelo3D;
  /** Resumo "L × P × A cm". */
  resumoMedidas: string;
  /** Medidas uma a uma. */
  medidas: MedidaViewModel[];
  /** Texto sobre a conferência de escala. */
  situacaoEscala: string;
  /** Se o botão de AR pode aparecer. */
  arDisponivel: boolean;
  /** true quando é um modelo demonstrativo (não é o prato real). */
  demonstrativo: boolean;
  /** true quando o 3D é aproximado (feito de uma foto) e o selo está ligado. */
  aproximado: boolean;
  /** Crédito e licença do arquivo, quando houver. */
  credito: string | null;
};

/** O que a página do produto precisa mostrar. */
export type DetalheProdutoViewModel = {
  /** Identidade pública para os contadores da página. */
  contextoEvento: ProdutoDoEvento;
  /** Dietas cadastradas pelo restaurante. */
  dietas?: Dieta[];
  /** Alergênicos cadastrados pelo restaurante. */
  alergenos?: Alergeno[];
  /** Nome do produto. */
  nome: string;
  /** Descrição. */
  descricao: string;
  /** Nome e descrição em inglês e espanhol, aplicados no navegador. */
  traducoes?: Traducoes;
  /** Preço formatado em reais. */
  preco: string;
  /** Foto de capa. */
  foto: FotoProduto;
  /** Link de volta ao cardápio, já no card do produto. */
  hrefVoltar: string;
  /** Dados 3D; `null` quando o produto aparece só com foto. */
  modelo: ModeloProdutoViewModel | null;
  /** Dia (Brasília) da marcação de esgotado entregue pelo servidor; ausente se disponível. */
  esgotadoEm?: string;
};

/** Monta a parte 3D a partir de um modelo utilizável. */
function montarModelo(produto: Produto & { modelo: Modelo3D }): ModeloProdutoViewModel {
  const { modelo } = produto;
  const { larguraCm, profundidadeCm, alturaCm } = modelo.dimensoes;
  return {
    modelo,
    resumoMedidas: formatarMedidas(modelo.dimensoes),
    medidas: [
      { chave: "largura", rotulo: "Largura", valor: formatarCm(larguraCm) },
      { chave: "profundidade", rotulo: "Profundidade", valor: formatarCm(profundidadeCm) },
      { chave: "altura", rotulo: "Altura", valor: formatarCm(alturaCm) },
    ],
    situacaoEscala: TEXTO_VALIDACAO_ESCALA[modelo.validacaoEscala],
    arDisponivel: temArDisponivel(produto),
    demonstrativo: modelo.origem === "demonstrativo",
    aproximado: mostrarSeloAproximado(modelo),
    credito: modelo.credito ?? null,
  };
}

/** Monta a página do produto. Modelo ausente ou não utilizável → só a foto. */
export function montarDetalheProduto(restauranteSlug: string, produto: Produto): DetalheProdutoViewModel {
  return {
    contextoEvento: { restaurante: restauranteSlug, produto: produto.slug },
    nome: produto.nome,
    descricao: produto.descricao,
    traducoes: produto.traducoes,
    preco: formatarPreco(produto.precoCentavos),
    foto: produto.foto,
    dietas: produto.dietas,
    alergenos: produto.alergenos,
    hrefVoltar: `/${restauranteSlug}#produto-${produto.slug}`,
    modelo: temModeloUtilizavel(produto) ? montarModelo(produto) : null,
    esgotadoEm: produto.esgotadoEm,
  };
}
