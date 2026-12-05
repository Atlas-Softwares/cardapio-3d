import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";

/** Contrato entre o formulário de produto e o editor. */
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
};
