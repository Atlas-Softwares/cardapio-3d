"use server";

import "server-only";
import {
  excluirCategoria, excluirProduto, lerPainel, marcarDestaque, marcarEsgotado, moverCategoria, salvarCategoria, salvarIdentidade,
  salvarProdutoComArquivos,
} from "@/server/repositorios/painel";
import { apagarTemporarios, receberArquivos } from "@/server/armazenamento/temporarios";
import { motivoDoLimite, reservarEnvio } from "@/server/auth/limite-envios";
import { exigirAdminDe } from "@/server/auth/sessao";
import { obterDadosPainel } from "./dados-iniciais";
import type { ArquivoPainel } from "../models/envio";
import { slugDoNome, validarNomeCategoria, validarNomeRestaurante, validarTextosProduto, type EdicaoPainel } from "../models/painel";

/** Arquivos que vieram no próprio pedido (disco local); os do envio direto já contaram no token. */
function arquivosDoPedido(pedido: EdicaoPainel<ArquivoPainel>): File[] {
  const candidatos = pedido.tipo === "identidade" ? [pedido.logo]
    : pedido.tipo === "produto" ? [pedido.foto, pedido.modelo?.glb, pedido.modelo?.usdz] : [];
  return candidatos.filter((arquivo): arquivo is File => arquivo instanceof Blob && arquivo.size > 0);
}

/**
 * Explica por que o envio direto foi recusado: o SDK do Blob não repassa a mensagem do
 * servidor ao navegador. Devolve a mensagem do limite de envios, ou undefined se não for isso.
 */
export async function motivoDoEnvioRecusado(slug: string, arquivos: number, bytes: number) {
  try {
    if (![arquivos, bytes].every((valor) => Number.isInteger(valor) && valor >= 0 && valor <= Number.MAX_SAFE_INTEGER)) return undefined;
    const { usuarioId } = await exigirAdminDe(slug);
    return await motivoDoLimite(usuarioId, arquivos, bytes);
  } catch {
    return undefined;
  }
}

/** Executa uma edição autorizada e devolve a representação já conferida pelo servidor. */
export async function editarPainel(slug: string, pedido: EdicaoPainel<ArquivoPainel>) {
  let temporarios: string[] = [];
  try {
    const atual = await lerPainel(slug);
    const anexos = arquivosDoPedido(pedido);
    if (anexos.length) {
      const { usuarioId } = await exigirAdminDe(slug);
      for (const arquivo of anexos) await reservarEnvio(usuarioId, arquivo.size);
    }
    // Depois da sessão conferida: troca as referências do envio direto pelos arquivos.
    const recebido = await receberArquivos(slug, pedido);
    temporarios = recebido.caminhos;
    const edicao = recebido.edicao;
    switch (edicao.tipo) {
      case "identidade": {
        const nome = validarNomeRestaurante(edicao.valor.nome);
        await salvarIdentidade(slug, {
          nome, logoUrl: atual.identidade.logoUrl, tema: edicao.valor.tema,
          avaliacaoGoogleUrl: edicao.valor.avaliacaoGoogleUrl?.trim() || null, publicado: atual.identidade.publicado,
          idiomas: edicao.valor.idiomas, horarios: edicao.valor.horarios,
        }, edicao.logo);
        break;
      }
      case "categoria": {
        const anterior = atual.categorias.find(({ id }) => id === edicao.id);
        if (edicao.id && !anterior) return { erro: "Categoria indisponível." };
        const nome = validarNomeCategoria(edicao.nome);
        const slugCategoria = anterior?.slug ?? slugDoNome(nome);
        if (!slugCategoria) return { erro: "Informe um nome válido para a categoria." };
        if (atual.categorias.some(({ id, slug }) => id !== edicao.id && slug === slugCategoria)) {
          return { erro: "Já existe uma categoria com esse nome." };
        }
        await salvarCategoria(slug, {
          slug: slugCategoria, nome, publicado: anterior?.publicado ?? true,
          ordem: anterior?.ordem ?? Math.max(0, ...atual.categorias.map(({ ordem }) => ordem)) + 1,
          traducoes: edicao.traducoes,
        }, edicao.id);
        break;
      }
      case "excluir-categoria":
        await excluirCategoria(slug, edicao.id);
        break;
      case "ordenar-categoria":
        await moverCategoria(slug, edicao.id, edicao.sentido);
        break;
      case "esgotado":
        await marcarEsgotado(slug, edicao.id, edicao.esgotado === true);
        break;
      case "destaque":
        await marcarDestaque(slug, edicao.id, edicao.destaque === true);
        break;
      case "excluir-produto":
        await excluirProduto(slug, edicao.id);
        break;
      case "produto": {
        const produto = edicao.valor;
        const anterior = atual.produtos.find(({ produtos }) => produtos.id === edicao.id)?.produtos;
        if (edicao.id && !anterior) return { erro: "Produto indisponível." };
        const categoria = atual.categorias.find(({ slug }) => slug === produto.categoriaSlug);
        if (!categoria) return { erro: "Selecione uma categoria do restaurante." };
        const { nome, descricao } = validarTextosProduto(produto);
        const slugProduto = anterior?.slug ?? slugDoNome(nome);
        if (!slugProduto) {
          return { erro: "Informe nome e descrição válidos." };
        }
        if (!produto.dimensoes) return { erro: "Informe as três medidas físicas." };
        if (!edicao.foto && !anterior?.fotoUrl) return { erro: "Selecione uma foto de capa." };
        await salvarProdutoComArquivos(slug, {
          categoriaId: categoria.id, slug: slugProduto, nome, descricao, precoCentavos: produto.precoCentavos,
          fotoUrl: anterior?.fotoUrl ?? "", fotoDescricao: edicao.foto ? nome : anterior?.fotoDescricao,
          fotoIlustrativa: edicao.foto ? false : anterior?.fotoIlustrativa,
          dimensoes: produto.dimensoes, publicado: anterior?.publicado ?? true,
          dietas: produto.dietas, alergenos: produto.alergenos, traducoes: produto.traducoes,
        }, { foto: edicao.foto, modelo: edicao.modelo }, edicao.id);
        break;
      }
      default:
        return { erro: "Operação indisponível." };
    }
    return { dados: await obterDadosPainel(slug) };
  } catch (erro) {
    if (erro instanceof Error) {
      const causa = erro.cause as { code?: string } | undefined;
      if (causa?.code === "23505") return { erro: "Já existe um cadastro com esse nome." };
      if (causa?.code === "23503") return { erro: "Este registro ainda está vinculado a outro cadastro." };
      if (/^(?:Acesso administrativo|Categoria não encontrada|Produto não encontrado|Mova ou exclua|Selecione|Informe|Envie|Cadastre|GLB |USDZ |O GLB|O conteúdo|O arquivo|O modelo|Use um GLB|Use arquivos|Textura |Diretório USDZ|Entrada USDZ|Cabeçalho USDZ|Caminho ou conteúdo USDZ|Conteúdo USDZ|Preço inválido|Limite de [0-9]+ destaques|A tradução|Traduções|Idioma|Este item não tem|Horário inválido|Limite de envios|Este GLB)/.test(erro.message)) {
        return { erro: erro.message };
      }
    }
    return { erro: "Não foi possível salvar a alteração. Tente novamente." };
  } finally {
    await apagarTemporarios(temporarios);
  }
}
