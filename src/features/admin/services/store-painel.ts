import { arquivoDoRestaurante, exigirAcesso, type DadosPainel, type UsuarioPainel } from "../models/painel";

/** Identifica a versão e o restaurante dos dados persistidos no navegador. */
function chavePainel(slug: string): string {
  return `cardapio3d:painel:v1:${slug}`;
}

/** Retém somente URLs de catálogo do próprio restaurante entre sessões. */
function urlPersistente(url: string | undefined, slug: string): string | undefined {
  return arquivoDoRestaurante(url, slug) ? url : undefined;
}

/** Prepara uma cópia persistível, descartando URLs de objeto sem mudar a sessão atual. */
function semArquivosLocais(dados: DadosPainel, base: DadosPainel, slug: string): DadosPainel {
  return {
    restaurante: {
      ...dados.restaurante,
      logo: urlPersistente(dados.restaurante.logo, slug) ?? base.restaurante.logo,
    },
    categorias: dados.categorias,
    produtos: dados.produtos.map((produto) => {
      const original = base.produtos.find(({ id }) => id === produto.id);
      const { modelo } = produto;
      return {
        ...produto,
        foto: urlPersistente(produto.foto.url, slug) ? produto.foto :
          original?.foto ?? { url: "", descricao: "", ilustrativa: false },
        modelo: modelo && urlPersistente(modelo.glbUrl, slug) ? {
          ...modelo,
          posterUrl: urlPersistente(modelo.posterUrl, slug) ?? "",
          usdzUrl: urlPersistente(modelo.usdzUrl, slug),
        } : undefined,
      };
    }),
  };
}

/** Lê a cópia local do restaurante autenticado, com recuo para os dados iniciais. */
export function lerStorePainel(usuario: UsuarioPainel, slug: string, base: DadosPainel, storage: Storage): DadosPainel {
  exigirAcesso(usuario, slug);
  exigirAcesso(usuario, base.restaurante.slug);
  try {
    const bruto = storage.getItem(chavePainel(slug));
    if (!bruto) return base;
    const dados: DadosPainel = JSON.parse(bruto);
    if (dados.restaurante.slug !== slug || typeof dados.restaurante.nome !== "string" || !dados.restaurante.tema ||
        !dados.categorias.every((item) => item.restauranteSlug === slug && typeof item.nome === "string" && typeof item.slug === "string") ||
        !dados.produtos.every((item) => item.restauranteSlug === slug && typeof item.nome === "string" &&
          Number.isSafeInteger(item.precoCentavos) && item.precoCentavos >= 0 && item.foto)) return base;
    return semArquivosLocais(dados, base, slug);
  } catch {
    return base;
  }
}

/** Grava somente os dados de propriedade do restaurante autenticado. */
export function gravarStorePainel(usuario: UsuarioPainel, slug: string, dados: DadosPainel, base: DadosPainel, storage: Storage) {
  exigirAcesso(usuario, slug);
  exigirAcesso(usuario, base.restaurante.slug);
  exigirAcesso(usuario, dados.restaurante.slug);
  if ([...dados.categorias, ...dados.produtos].some((item) => item.restauranteSlug !== slug)) {
    throw new Error("O cadastro contém registros de outro restaurante.");
  }
  storage.setItem(chavePainel(slug), JSON.stringify(semArquivosLocais(dados, base, slug)));
}
