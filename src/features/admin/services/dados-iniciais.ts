import "server-only";

import { urlModelo } from "@/server/armazenamento/url-modelo";
import { lerPainel } from "@/server/repositorios/painel";
import { hojeNoBrasil } from "@/features/cardapio/models/disponibilidade";
import { type DadosPainel } from "../models/painel";

/** Adapta o cadastro autorizado do banco para as telas cliente. */
export async function obterDadosPainel(restauranteSlug: string): Promise<DadosPainel> {
  const { identidade, categorias, produtos } = await lerPainel(restauranteSlug);
  // Depois da sessão conferida (rota dinâmica): o dia de hoje é calculado a cada leitura.
  const hoje = hojeNoBrasil();
  return {
    restaurante: {
      slug: identidade.slug, nome: identidade.nome, logo: identidade.logoUrl, tema: identidade.tema,
      avaliacaoGoogleUrl: identidade.avaliacaoGoogleUrl ?? undefined, idiomas: identidade.idiomas,
      horarios: identidade.horarios,
    },
    categorias: categorias.map(({ id, slug, nome, ordem, traducoes }) => ({ id, slug, nome, ordem, restauranteSlug, traducoes })),
    produtos: produtos.map(({ produtos: produto, modelos_3d: modelo }) => {
      const { larguraCm, profundidadeCm, alturaCm } = produto;
      const dimensoes = larguraCm !== null && profundidadeCm !== null && alturaCm !== null
        ? { larguraCm, profundidadeCm, alturaCm } : undefined;
      return {
        id: produto.id, slug: produto.slug, restauranteSlug, nome: produto.nome, descricao: produto.descricao,
        categoriaSlug: categorias.find(({ id }) => id === produto.categoriaId)?.slug ?? "",
        precoCentavos: produto.precoCentavos, dimensoes,
        dietas: produto.dietas, alergenos: produto.alergenos, traducoes: produto.traducoes,
        destaque: produto.destaque, esgotadoHoje: produto.esgotadoEm === hoje,
        foto: { url: produto.fotoUrl, descricao: produto.fotoDescricao, ilustrativa: produto.fotoIlustrativa },
        modelo: modelo && dimensoes ? {
          dimensoes, glbUrl: urlModelo(modelo.glbChave, restauranteSlug, "glb"),
          usdzUrl: modelo.usdzChave ? urlModelo(modelo.usdzChave, restauranteSlug, "usdz") : undefined,
          posterUrl: modelo.posterUrl, validacaoEscala: modelo.validacaoEscala,
          arHabilitado: modelo.arHabilitado, origem: modelo.origem, credito: modelo.credito ?? undefined,
          medidasArquivo: modelo.medidasArquivo,
          ...(modelo.medidasArquivo.pratoDaFoto ? { pratoDaFoto: true } : {}),
        } : undefined,
      };
    }),
  };
}
