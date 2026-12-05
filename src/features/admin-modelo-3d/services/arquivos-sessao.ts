import type { DimensoesFisicas } from "@/shared/types/modelo-3d";

/** Metadados de um arquivo aceito durante a sessão do painel. */
type ArquivoSessao = {
  /** Restaurante que selecionou o arquivo. */
  restauranteSlug: string;
  /** Nome original exibido no editor. */
  nome: string;
  /** Medidas lidas do GLB. Ausentes para USDZ. */
  medidas?: DimensoesFisicas;
};

// DECISÃO: URLs de objeto duram até descarregar a página, permitindo reabrir
// um produto no painel ou cancelar a edição sem quebrar o modelo anterior.
/** Arquivos locais desta página, indexados pela URL de objeto. */
const arquivos = new Map<string, ArquivoSessao>();

/** Cria uma URL com o MIME correto e registra sua origem no painel. */
export function guardarArquivo(restauranteSlug: string, arquivo: File, medidas?: DimensoesFisicas) {
  const mime = medidas ? "model/gltf-binary" : "model/vnd.usdz+zip";
  const url = URL.createObjectURL(new Blob([arquivo], { type: mime }));
  arquivos.set(url, { restauranteSlug, nome: arquivo.name, medidas });
  return url;
}

/** Resolve os metadados locais apenas no restaurante de origem. */
export function consultarArquivo(restauranteSlug: string, url?: string) {
  const arquivo = url ? arquivos.get(url) : undefined;
  return arquivo?.restauranteSlug === restauranteSlug ? arquivo : undefined;
}
