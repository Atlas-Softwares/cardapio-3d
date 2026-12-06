import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";

/** Contrato entre o formulário de produto e o editor (etapa 3, "Modelo 3D"). */
export type PropsEditorModelo3D = {
  /** Restaurante que está editando o produto. */
  restauranteSlug: string;
  /** Medidas físicas informadas no formulário, em centímetros. */
  dimensoes: DimensoesFisicas;
  /** Estado atual do modelo no formulário. */
  valor?: Modelo3D;
  /** Recebe o modelo atualizado ou undefined após a remoção. */
  onChange: (modelo?: Modelo3D) => void;
  /** Slug do produto usado para gerar o link público. */
  produtoSlug?: string;
  /** Foto de capa do produto usada na prévia e no cadastro do modelo. */
  posterUrl?: string;
  /** Volta à etapa das medidas ("Corrigir as medidas"), quando o formulário oferece. */
  aoCorrigirMedidas?: () => void;
  /** Recebe as medidas do prato depois da calibração do modelo escaneado (viram as do produto). */
  aoCalibrar?: (dimensoes: DimensoesFisicas) => void;
  /** Nome do prato, usado no guia de escaneamento. */
  nomeProduto?: string;
};

/** Contrato da etapa 4, "Testar no celular". */
export type PropsTesteNoCelular = {
  /** Restaurante do produto. */
  restauranteSlug: string;
  /** Slug da página pública do produto. */
  produtoSlug?: string;
  /** Se o produto já foi salvo (só então a página pública existe). */
  publicado: boolean;
  /** Medidas cadastradas, em centímetros. */
  dimensoes: DimensoesFisicas;
  /** Modelo do rascunho. */
  valor?: Modelo3D;
  /** Recebe o modelo com o resultado do teste físico. */
  onChange: (modelo?: Modelo3D) => void;
};
