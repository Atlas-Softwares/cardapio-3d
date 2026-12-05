import type { Categoria } from "@/features/cardapio/models/categoria";
import { ordenarCategorias } from "@/features/cardapio/models/categoria";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import { validarLinkAvaliacao } from "@/features/cardapio/models/avaliacao";
import { arquivoDoRestaurante, criarIdLocal, exigirAcesso, slugDoNome, type DadosPainel, type ProdutoPainel, type UsuarioPainel } from "../models/painel";

/** Operações da edição local, associadas ao restaurante ativo. */
export type EdicaoPainel =
  | { tipo: "identidade"; valor: Restaurante }
  | { tipo: "categoria"; id?: string; nome: string }
  | { tipo: "excluir-categoria"; id: string }
  | { tipo: "ordenar-categoria"; id: string; sentido: -1 | 1 }
  | { tipo: "produto"; valor: ProdutoPainel }
  | { tipo: "excluir-produto"; id: string };

/** Aplica posições consecutivas na ordem da lista. */
function renumerar(categorias: Categoria[]): Categoria[] {
  return categorias.map((categoria, indice) => ({ ...categoria, ordem: indice + 1 }));
}

/** Permite arquivos do catálogo ativo e objetos temporários criados no navegador. */
function conferirArquivos(slug: string, ...urls: (string | undefined)[]) {
  if (urls.some((url) => url && !url.startsWith("blob:") && !arquivoDoRestaurante(url, slug))) {
    throw new Error("Use arquivos do restaurante ativo.");
  }
}

/** Aplica uma edição apenas aos dados e registros do restaurante autorizado. */
export function aplicarEdicao(usuario: UsuarioPainel, slug: string, dados: DadosPainel, edicao: EdicaoPainel): DadosPainel {
  exigirAcesso(usuario, slug);
  exigirAcesso(usuario, dados.restaurante.slug);
  if ([...dados.categorias, ...dados.produtos].some((item) => item.restauranteSlug !== slug)) {
    throw new Error("O cadastro contém registros de outro restaurante.");
  }

  switch (edicao.tipo) {
    case "identidade": {
      exigirAcesso(usuario, edicao.valor.slug);
      conferirArquivos(slug, edicao.valor.logo);
      const nome = edicao.valor.nome.trim();
      const link = validarLinkAvaliacao(edicao.valor.avaliacaoGoogleUrl);
      if (!nome) throw new Error("Informe o nome do restaurante.");
      if (edicao.valor.avaliacaoGoogleUrl?.trim() && !link) throw new Error("Informe um link HTTPS de avaliação do Google.");
      return { ...dados, restaurante: { ...edicao.valor, nome, avaliacaoGoogleUrl: link ?? undefined } };
    }
    case "categoria": {
      const nome = edicao.nome.trim();
      const anterior = dados.categorias.find((categoria) => categoria.id === edicao.id);
      const slugCategoria = anterior?.slug ?? slugDoNome(nome);
      if (!nome || !slugCategoria) throw new Error("Informe um nome válido para a categoria.");
      if (edicao.id && !anterior) throw new Error("Categoria indisponível.");
      if (dados.categorias.some((categoria) => categoria.id !== edicao.id && categoria.slug === slugCategoria)) {
        throw new Error("Já existe uma categoria com esse nome.");
      }
      if (anterior) {
        return { ...dados, categorias: dados.categorias.map((categoria) =>
          categoria.id === anterior.id ? { ...categoria, nome } : categoria) };
      }
      const nova = { id: criarIdLocal(), restauranteSlug: slug, slug: slugCategoria, nome, ordem: dados.categorias.length + 1 };
      return { ...dados, categorias: renumerar([...ordenarCategorias(dados.categorias), nova]) };
    }
    case "excluir-categoria": {
      const categoria = dados.categorias.find((item) => item.id === edicao.id);
      if (!categoria) throw new Error("Categoria indisponível.");
      if (dados.produtos.some((produto) => produto.categoriaSlug === categoria.slug)) {
        throw new Error("Mova ou exclua os produtos desta categoria antes de removê-la.");
      }
      return { ...dados, categorias: renumerar(ordenarCategorias(dados.categorias).filter((item) => item.id !== edicao.id)) };
    }
    case "ordenar-categoria": {
      const categorias = ordenarCategorias(dados.categorias);
      const indice = categorias.findIndex(({ id }) => id === edicao.id);
      const destino = indice + edicao.sentido;
      if (indice < 0 || destino < 0 || destino >= categorias.length) return dados;
      [categorias[indice], categorias[destino]] = [categorias[destino], categorias[indice]];
      return { ...dados, categorias: renumerar(categorias) };
    }
    case "produto": {
      const produto = edicao.valor;
      exigirAcesso(usuario, produto.restauranteSlug);
      conferirArquivos(slug, produto.foto.url, produto.modelo?.glbUrl, produto.modelo?.usdzUrl, produto.modelo?.posterUrl);
      const anterior = dados.produtos.find(({ id }) => id === produto.id);
      const nome = produto.nome.trim();
      const descricao = produto.descricao.trim();
      const slugProduto = anterior?.slug ?? slugDoNome(nome);
      if (!nome || !slugProduto || !descricao) throw new Error("Informe nome e descrição válidos.");
      if (!Number.isSafeInteger(produto.precoCentavos) || produto.precoCentavos < 0) throw new Error("Informe um preço válido.");
      if (!produto.dimensoes || Object.values(produto.dimensoes).some((medida) => !Number.isFinite(medida) || medida <= 0)) {
        throw new Error("Informe as três medidas físicas em centímetros.");
      }
      if (!produto.foto.url) throw new Error("Selecione uma foto de capa.");
      if (!dados.categorias.some(({ slug: categoria }) => categoria === produto.categoriaSlug)) throw new Error("Selecione uma categoria.");
      if (dados.produtos.some(({ id, slug: item }) => id !== produto.id && item === slugProduto)) {
        throw new Error("Já existe um produto com esse nome.");
      }
      const atualizado = { ...produto, nome, descricao, slug: slugProduto };
      return { ...dados, produtos: anterior
        ? dados.produtos.map((item) => item.id === produto.id ? atualizado : item)
        : [...dados.produtos, atualizado] };
    }
    case "excluir-produto": {
      if (!dados.produtos.some(({ id }) => id === edicao.id)) throw new Error("Produto indisponível.");
      return { ...dados, produtos: dados.produtos.filter(({ id }) => id !== edicao.id) };
    }
  }
}
