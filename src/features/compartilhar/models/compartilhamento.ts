// Regras do compartilhamento de um prato: endereço canônico e texto curto.

/** O que o botão "Compartilhar" envia para a folha do sistema ou copia. */
export type DadosCompartilhamento = {
  /** Título do compartilhamento (nome do prato e do restaurante). */
  titulo: string;
  /** Frase curta que acompanha o link. */
  texto: string;
  /** Caminho canônico do prato, sem busca, filtros ou âncora (ex.: `/demo/abacate`). */
  caminho: string;
  /** Endereço completo com o domínio configurado; ausente quando não há domínio definido. */
  url?: string;
};

/**
 * Origem pública configurada em `NEXT_PUBLIC_SITE_URL` (ex.: `https://cardapio.com.br`).
 * Devolve `undefined` quando a variável falta ou não é uma URL http/https válida.
 */
export function origemConfigurada(valor = process.env.NEXT_PUBLIC_SITE_URL): string | undefined {
  if (!valor) return undefined;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

/** Caminho canônico do prato, com os slugs codificados. */
export function caminhoDoProduto(restauranteSlug: string, produtoSlug: string): string {
  return `/${encodeURIComponent(restauranteSlug)}/${encodeURIComponent(produtoSlug)}`;
}

/**
 * Monta os dados do compartilhamento de um prato.
 * DECISÃO: o link é sempre o canônico (sem `?q=`, `?dieta=` nem `#produto-`): quem recebe
 * abre o prato, não a busca de quem enviou.
 */
export function montarCompartilhamento(
  restaurante: { slug: string; nome: string },
  produto: { slug: string; nome: string },
  preco: string,
  origem = origemConfigurada(),
): DadosCompartilhamento {
  const caminho = caminhoDoProduto(restaurante.slug, produto.slug);
  return {
    titulo: `${produto.nome} — ${restaurante.nome}`,
    texto: `${produto.nome} por ${preco} no cardápio de ${restaurante.nome}.`,
    caminho,
    url: origem ? origem + caminho : undefined,
  };
}

/** Endereço final: o configurado ou, sem ele, a origem em que a página está aberta. */
export function enderecoParaCompartilhar(dados: DadosCompartilhamento, origemAtual: string): string {
  return dados.url ?? origemAtual + dados.caminho;
}
