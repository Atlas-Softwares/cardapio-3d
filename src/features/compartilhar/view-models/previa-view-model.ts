// Dados prontos para a imagem de prévia (Open Graph) do restaurante e do prato.
import { formatarPreco } from "@/features/cardapio/models/preco";
import { temModeloUtilizavel, type Produto } from "@/features/cardapio/models/produto";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import { derivarTema } from "@/features/cardapio/models/tema-contraste";
import { encurtarDescricao } from "@/features/cardapio/view-models/metadados-view-model";

/** Tamanho padrão da prévia nos apps de mensagem e redes (1,91:1). */
export const TAMANHO_PREVIA = { width: 1200, height: 630 } as const;

/** Largura da faixa da foto do prato, à esquerda. */
export const LARGURA_FOTO = 520;

/** Lado do quadro do logo na prévia do restaurante. */
export const LADO_LOGO = 220;

/** Cores do tema já com contraste garantido para o texto. */
export type CoresPrevia = {
  /** Fundo da imagem. */
  fundo: string;
  /** Texto principal. */
  texto: string;
  /** Texto secundário (≥ 4,5:1 sobre o fundo). */
  textoSuave: string;
  /** Destaque com ≥ 3:1 sobre o fundo (preço). */
  destaque: string;
  /** Faixa decorativa da base, na cor primária (não precisa de contraste). */
  faixa: string;
  /** Fundo do selo. */
  selo: string;
  /** Texto do selo. */
  sobreSelo: string;
  /** Quadro do logo. */
  superficie: string;
  /** Sobra em volta da foto que cabe inteira (ilustrações). */
  superficie2: string;
};

/** O que a imagem de prévia mostra. */
export type PreviaViewModel = {
  /** Cores do restaurante. */
  cores: CoresPrevia;
  /** Nome do restaurante (linha de cima no prato; título na prévia do restaurante). */
  restaurante: string;
  /** Nome do prato ou do restaurante, em destaque. */
  titulo: string;
  /** Preço (prato) ou descrição curta (restaurante). */
  detalhe?: string;
  /** Selo no rodapé, ex.: "Veja em 3D na sua mesa". */
  selo?: string;
  /** Foto ou logo já convertidos em `data:` URL; ausente quando não deu para ler. */
  imagem: string | null;
  /** Texto alternativo da imagem gerada. */
  alt: string;
};

/** Cores da prévia a partir do tema do restaurante. */
export function coresDaPrevia(restaurante: Restaurante): CoresPrevia {
  const tema = derivarTema(restaurante.tema);
  return {
    fundo: tema.fundo,
    texto: tema.texto,
    textoSuave: tema.textoSuave,
    destaque: tema.foco,
    faixa: tema.primaria,
    selo: tema.secundaria,
    sobreSelo: tema.sobreSecundaria,
    superficie: tema.superficie,
    superficie2: tema.superficie2,
  };
}

/**
 * Como a foto entra na faixa da prévia. Foto enviada (JPEG/PNG/WebP) corta para preencher;
 * ilustração SVG (demonstrações) cabe inteira, porque traz texto na borda que o corte partiria.
 */
export function ajusteDaFoto(url: string): "cover" | "contain" {
  return /.svg$/i.test(url) ? "contain" : "cover";
}

/** Prévia do prato: foto, nome, preço e nome do restaurante. */
export function montarPreviaProduto(restaurante: Restaurante, produto: Produto, imagem: string | null): PreviaViewModel {
  const preco = formatarPreco(produto.precoCentavos);
  return {
    cores: coresDaPrevia(restaurante),
    restaurante: encurtarDescricao(restaurante.nome, 48),
    titulo: encurtarDescricao(produto.nome, 70),
    detalhe: preco,
    selo: temModeloUtilizavel(produto) ? "Veja em 3D na sua mesa" : undefined,
    imagem,
    alt: `${produto.nome}, ${preco}, no cardápio de ${restaurante.nome}`,
  };
}

/** Prévia do cardápio: logo, nome e descrição do restaurante. */
export function montarPreviaRestaurante(restaurante: Restaurante, imagem: string | null): PreviaViewModel {
  return {
    cores: coresDaPrevia(restaurante),
    restaurante: restaurante.nome,
    titulo: encurtarDescricao(restaurante.nome, 60),
    detalhe: restaurante.descricao ? encurtarDescricao(restaurante.descricao, 120) : undefined,
    selo: "Cardápio digital",
    imagem,
    alt: `Cardápio de ${restaurante.nome}`,
  };
}
