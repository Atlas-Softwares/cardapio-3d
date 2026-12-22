"use server";

import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { validarNomeCategoria, validarNomeRestaurante, validarTextosProduto } from "../../features/admin/models/painel";
import { ALERGENOS, DIETAS, validarDeclaracoes, validarOpcoesAlimentares } from "../../features/cardapio/models/alimentacao";
import { validarLinkAvaliacao } from "../../features/cardapio/models/avaliacao";
import { hojeNoBrasil, LIMITE_DESTAQUES } from "../../features/cardapio/models/disponibilidade";
import type { TemaRestaurante } from "../../features/cardapio/models/restaurante";
import { normalizarCor, TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { conferirDimensoes } from "../../features/modelos-3d/models/escala";
import { LIMITE_GLB_BYTES } from "../../features/modelos-3d/models/arquivo";
import type { DimensoesFisicas, OrigemModelo, ValidacaoEscala } from "../../shared/types/modelo-3d";
import { prepararImagem } from "../armazenamento/imagem";
import { descartarArquivos, gravarComDescarte, novoDescarte, type Descarte } from "../armazenamento/limpeza";
import { armazenamento, interpretarChave, type ExtensaoArquivo } from "../armazenamento/local";
import { exigirAdminDe } from "../auth/sessao";
import { obterBanco } from "../db/cliente";
import { categorias, modelos3d, produtos, restaurantes } from "../db/schema";
import { validarHorarios } from "../../features/horario/models/horario";
import { validarIdiomasHabilitados, validarTraducoes, type IdiomaExtra } from "../../features/idiomas/models/idiomas";
import { otimizarGlb } from "../modelos/otimizar-glb";
import { validarUploadGlb, validarUploadUsdz } from "../modelos/validar-upload";

/** Transação comum aos drivers do painel. */
type Transacao = Parameters<Parameters<Awaited<ReturnType<typeof obterBanco>>["transaction"]>[0]>[0];

/** Campos editáveis de uma categoria. */
type CategoriaEditavel = Pick<typeof categorias.$inferInsert, "slug" | "nome" | "ordem" | "publicado" | "traducoes">;

/** Campos editáveis de um produto, com medidas opcionais para itens sem modelo. */
type ProdutoEditavel = Pick<typeof produtos.$inferInsert,
  "categoriaId" | "slug" | "nome" | "descricao" | "precoCentavos" | "fotoUrl" | "fotoDescricao" | "fotoIlustrativa" | "publicado" | "dietas" | "alergenos" | "traducoes"> & {
  /** Medidas físicas completas ou null para limpar o cadastro. */
  dimensoes?: DimensoesFisicas | null;
};

/** Identidade editável do restaurante. */
type IdentidadeEditavel = {
  /** Nome exibido. */
  nome: string;
  /** URL do logotipo. */
  logoUrl: string;
  /** Cores da marca. */
  tema: TemaRestaurante;
  /** Link HTTPS de avaliação ou null para removê-lo. */
  avaliacaoGoogleUrl: string | null;
  /** Visibilidade do cardápio. */
  publicado: boolean;
  /** Idiomas extras do cardápio; ausente mantém os atuais. */
  idiomas?: IdiomaExtra[];
  /** Horário de funcionamento; ausente mantém o atual, null apaga. */
  horarios?: unknown;
};

/** Invalida as leituras públicas do restaurante após uma mutação. */
function invalidar(slug: string) {
  updateTag(`restaurante:${slug}`);
}

/** Arquivos referenciados por um modelo, para conferir o descarte depois da gravação. */
function arquivosDoModelo(modelo?: Pick<typeof modelos3d.$inferSelect, "glbChave" | "usdzChave" | "posterUrl">) {
  return modelo ? [modelo.glbChave, modelo.usdzChave, modelo.posterUrl] : [];
}

/** Salva um arquivo e o anota como novo, para sair do armazenamento se a gravação for desfeita. */
async function salvarNovo(descarte: Descarte, restauranteId: string, produtoId: string, extensao: ExtensaoArquivo, bytes: Uint8Array) {
  const chave = await armazenamento.salvar(restauranteId, produtoId, extensao, bytes);
  descarte.novas.push(chave);
  return chave;
}

/** Valida o slug usado nas rotas, consultas e tags de cache. */
function validarSlug(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) throw new Error("Slug inválido.");
}

/** Exige dimensões positivas e finitas em todos os eixos. */
function validarMedidas(medidas: DimensoesFisicas) {
  if (![medidas.larguraCm, medidas.profundidadeCm, medidas.alturaCm].every((eixo) => Number.isFinite(eixo) && eixo > 0)) {
    throw new Error("Informe as três medidas positivas e finitas.");
  }
}

/** Restringe as URLs do cadastro a caminhos locais ou HTTPS sem credenciais. */
function validarUrlImagem(valor: string, restauranteId: string) {
  if (typeof valor !== "string" || /[\\\s]/u.test(valor)) throw new Error("URL de imagem inválida.");
  if (valor.startsWith("/") && !valor.startsWith("//")) {
    const caminho = new URL(valor, "https://local.invalid").pathname;
    if (caminho.startsWith("/arquivos/") &&
        interpretarChave(caminho.slice("/arquivos/".length))?.restauranteId !== restauranteId) {
      throw new Error("Use arquivos do restaurante ativo.");
    }
    return valor;
  }
  const url = new URL(valor);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("URL de imagem inválida.");
  return url.href;
}

/** Troca a posição de duas categorias do mesmo restaurante na mesma transação. */
export async function moverCategoria(slug: string, id: string, sentido: -1 | 1) {
  const { restauranteId } = await exigirAdminDe(slug);
  if (sentido !== -1 && sentido !== 1) throw new Error("Ordem inválida.");
  await (await obterBanco()).transaction(async (tx) => {
    const lista = await tx.select().from(categorias).where(eq(categorias.restauranteId, restauranteId))
      .orderBy(categorias.ordem, categorias.id).for("update");
    const indice = lista.findIndex((categoria) => categoria.id === id);
    if (indice < 0) throw new Error("Categoria não encontrada.");
    const destino = indice + sentido;
    if (destino < 0 || destino >= lista.length) return;
    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
    for (const [ordem, categoria] of lista.entries()) {
      if (categoria.ordem !== ordem + 1) await tx.update(categorias).set({ ordem: ordem + 1 })
        .where(and(eq(categorias.id, categoria.id), eq(categorias.restauranteId, restauranteId)));
    }
  });
  invalidar(slug);
}

/** Lista o cadastro completo de um restaurante administrado pelo usuário. */
export async function lerPainel(slug: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const banco = await obterBanco();
  const [identidade] = await banco.select().from(restaurantes).where(eq(restaurantes.id, restauranteId));
  const listaCategorias = await banco.select().from(categorias).where(eq(categorias.restauranteId, restauranteId)).orderBy(categorias.ordem);
  const listaProdutos = await banco.select().from(produtos)
    .leftJoin(modelos3d, and(eq(modelos3d.produtoId, produtos.id), eq(modelos3d.restauranteId, restauranteId)))
    .where(eq(produtos.restauranteId, restauranteId));
  return { identidade, categorias: listaCategorias, produtos: listaProdutos };
}

/**
 * Marca o prato como esgotado hoje (horário de Brasília) ou o devolve ao cardápio.
 * Guarda o dia da marcação: no dia seguinte o prato volta sozinho.
 */
export async function marcarEsgotado(slug: string, id: string, esgotado: boolean) {
  const { restauranteId } = await exigirAdminDe(slug);
  const [salvo] = await (await obterBanco()).update(produtos).set({ esgotadoEm: esgotado ? hojeNoBrasil() : null })
    .where(and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId))).returning();
  if (!salvo) throw new Error("Produto não encontrado.");
  invalidar(slug);
}

/** Destaca o prato no topo do cardápio (até LIMITE_DESTAQUES por restaurante) ou tira o destaque. */
export async function marcarDestaque(slug: string, id: string, destaque: boolean) {
  const { restauranteId } = await exigirAdminDe(slug);
  await (await obterBanco()).transaction(async (tx) => {
    // Trava o restaurante: dois pedidos ao mesmo tempo não passam juntos do limite.
    await tx.select({ id: restaurantes.id }).from(restaurantes).where(eq(restaurantes.id, restauranteId)).for("update");
    const filtro = and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId));
    const [atual] = await tx.select({ destaque: produtos.destaque }).from(produtos).where(filtro).for("update");
    if (!atual) throw new Error("Produto não encontrado.");
    if (destaque && !atual.destaque) {
      const destacados = await tx.select({ id: produtos.id }).from(produtos)
        .where(and(eq(produtos.restauranteId, restauranteId), eq(produtos.destaque, true)));
      if (destacados.length >= LIMITE_DESTAQUES) {
        throw new Error(`Limite de ${LIMITE_DESTAQUES} destaques atingido. Tire o destaque de outro prato antes.`);
      }
    }
    await tx.update(produtos).set({ destaque }).where(filtro);
  });
  invalidar(slug);
}

/** Cria ou atualiza uma categoria do restaurante autorizado. */
export async function salvarCategoria(slug: string, entrada: CategoriaEditavel, id?: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  validarSlug(entrada.slug);
  const nome = validarNomeCategoria(entrada.nome);
  const valores = {
    slug: entrada.slug, nome, ordem: entrada.ordem, publicado: entrada.publicado,
    // Ausente mantém as traduções gravadas; o nome traduzido segue o limite do português.
    traducoes: entrada.traducoes === undefined ? undefined : validarTraducoes(entrada.traducoes, { nome: 80 }),
  };
  const banco = await obterBanco();
  const [salva] = id === undefined
    ? await banco.insert(categorias).values({ ...valores, restauranteId }).returning()
    : await banco.update(categorias).set(valores).where(and(eq(categorias.id, id), eq(categorias.restauranteId, restauranteId))).returning();
  if (!salva) throw new Error("Categoria não encontrada.");
  invalidar(slug);
  return salva;
}

/** Exclui uma categoria vazia do restaurante autorizado. */
export async function excluirCategoria(slug: string, id: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const [emUso] = await (await obterBanco()).select({ id: produtos.id }).from(produtos)
    .where(and(eq(produtos.restauranteId, restauranteId), eq(produtos.categoriaId, id))).limit(1);
  if (emUso) throw new Error("Mova ou exclua os produtos desta categoria antes de removê-la.");
  const [excluida] = await (await obterBanco()).delete(categorias)
    .where(and(eq(categorias.id, id), eq(categorias.restauranteId, restauranteId))).returning();
  if (!excluida) throw new Error("Categoria não encontrada.");
  invalidar(slug);
}

/** Cria ou atualiza um produto, invalidando a escala e desligando AR se as medidas mudarem. */
export async function salvarProduto(slug: string, entrada: ProdutoEditavel, id?: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const textos = validarTextosProduto(entrada);
  const descarte = novoDescarte();
  const produto = await (await obterBanco()).transaction((tx) =>
    gravarProduto(tx, restauranteId, { ...entrada, ...textos }, descarte, id));
  invalidar(slug);
  await descartarArquivos(descarte.anteriores);
  return produto;
}

/** Grava os campos de um produto dentro de uma transação do restaurante. */
async function gravarProduto(
  tx: Transacao, restauranteId: string, entrada: ProdutoEditavel, descarte: Descarte, id?: string, novoId?: string,
) {
  validarSlug(entrada.slug);
  if (!Number.isInteger(entrada.precoCentavos) || entrada.precoCentavos < 0) throw new Error("Preço inválido.");
  const medidas = entrada.dimensoes;
  if (medidas) validarMedidas(medidas);
  const valores = {
    categoriaId: entrada.categoriaId, slug: entrada.slug, nome: entrada.nome, descricao: entrada.descricao,
    precoCentavos: entrada.precoCentavos, fotoUrl: validarUrlImagem(entrada.fotoUrl, restauranteId), fotoDescricao: entrada.fotoDescricao,
    fotoIlustrativa: entrada.fotoIlustrativa, publicado: entrada.publicado,
    dietas: validarOpcoesAlimentares(DIETAS, entrada.dietas),
    alergenos: validarOpcoesAlimentares(ALERGENOS, entrada.alergenos),
    traducoes: entrada.traducoes === undefined ? undefined : validarTraducoes(entrada.traducoes, { nome: 100, descricao: 1000 }),
    larguraCm: medidas === undefined ? undefined : medidas?.larguraCm ?? null,
    profundidadeCm: medidas === undefined ? undefined : medidas?.profundidadeCm ?? null,
    alturaCm: medidas === undefined ? undefined : medidas?.alturaCm ?? null,
  };
  const [categoria] = await tx.select({ id: categorias.id }).from(categorias)
    .where(and(eq(categorias.id, valores.categoriaId), eq(categorias.restauranteId, restauranteId)));
  if (!categoria) throw new Error("Categoria não encontrada.");
  if (id === undefined) {
    validarDeclaracoes(valores.dietas ?? [], valores.alergenos ?? []);
    const [criado] = await tx.insert(produtos).values({ ...valores, restauranteId, id: novoId }).returning();
    return criado;
  }
  const filtro = and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId));
  const [atual] = await tx.select().from(produtos).where(filtro).for("update");
  if (!atual) throw new Error("Produto não encontrado.");
  descarte.anteriores.push(atual.fotoUrl);
  validarDeclaracoes(valores.dietas ?? atual.dietas, valores.alergenos ?? atual.alergenos);
  const [salvo] = await tx.update(produtos).set(valores).where(filtro).returning();
  if (atual.larguraCm !== salvo.larguraCm || atual.profundidadeCm !== salvo.profundidadeCm || atual.alturaCm !== salvo.alturaCm) {
    const filtroModelo = and(eq(modelos3d.produtoId, id), eq(modelos3d.restauranteId, restauranteId));
    const [modelo] = await tx.select().from(modelos3d).where(filtroModelo);
    if (modelo) {
      const validacao = medidas ? conferirDimensoes(modelo.medidasArquivo, medidas).status : "pendente";
      await tx.update(modelos3d).set({
        validacaoEscala: validacao === "validada-arquivo" && modelo.usdzChave ? "pendente" : validacao,
        validadoAparelhoPor: null, validadoAparelhoEm: null, arHabilitado: false, atualizadoEm: new Date(),
      }).where(filtroModelo);
    }
  }
  return salvo;
}

/** Exclui o produto e retira as referências públicas aos arquivos associados. */
export async function excluirProduto(slug: string, id: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const anteriores = await (await obterBanco()).transaction(async (tx) => {
    // O modelo sai em cascata com o produto: guarda os arquivos dele antes.
    const [modelo] = await tx.select().from(modelos3d)
      .where(and(eq(modelos3d.produtoId, id), eq(modelos3d.restauranteId, restauranteId))).for("update");
    const [excluido] = await tx.delete(produtos)
      .where(and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId))).returning();
    if (!excluido) throw new Error("Produto não encontrado.");
    return [excluido.fotoUrl, ...arquivosDoModelo(modelo)];
  });
  invalidar(slug);
  await descartarArquivos(anteriores);
}

/** Atualiza a identidade e valida o link de avaliação no servidor. */
export async function salvarIdentidade(slug: string, entrada: IdentidadeEditavel, logo?: File) {
  const { restauranteId } = await exigirAdminDe(slug);
  const nome = validarNomeRestaurante(entrada.nome);
  const avaliacaoGoogleUrl = validarLinkAvaliacao(entrada.avaliacaoGoogleUrl);
  if (entrada.avaliacaoGoogleUrl !== null && !avaliacaoGoogleUrl) throw new Error("Informe um link HTTPS de avaliação do Google.");
  const tema = {
    primaria: normalizarCor(entrada.tema.primaria, TEMA_PADRAO.primaria),
    secundaria: normalizarCor(entrada.tema.secundaria, TEMA_PADRAO.secundaria),
    fundo: normalizarCor(entrada.tema.fundo, TEMA_PADRAO.fundo),
    texto: normalizarCor(entrada.tema.texto, TEMA_PADRAO.texto),
  };
  // Valida antes de gravar o logo: um horário inválido não deixa arquivo órfão.
  const horarios = entrada.horarios === undefined ? undefined : validarHorarios(entrada.horarios);
  const descarte = novoDescarte();
  await gravarComDescarte(descarte, async () => {
    const logoUrl = logo ? armazenamento.url(await salvarNovo(descarte, restauranteId, restauranteId, "webp", await prepararImagem(logo)))
      : validarUrlImagem(entrada.logoUrl, restauranteId);
    await (await obterBanco()).transaction(async (tx) => {
      const [atual] = await tx.select({ logoUrl: restaurantes.logoUrl }).from(restaurantes)
        .where(eq(restaurantes.id, restauranteId)).for("update");
      descarte.anteriores.push(atual?.logoUrl);
      await tx.update(restaurantes).set({
        nome, logoUrl, tema, avaliacaoGoogleUrl, publicado: entrada.publicado,
        idiomas: entrada.idiomas === undefined ? undefined : validarIdiomasHabilitados(entrada.idiomas),
        horarios,
      }).where(eq(restaurantes.id, restauranteId));
    });
  });
  invalidar(slug);
  updateTag("restaurantes");
  await descartarArquivos(descarte.anteriores);
}

/** Metadados editáveis do modelo enviado pelo painel. */
type ModeloEditavel = {
  /** GLB obrigatório e integral para substituição. */
  glb: File;
  /** USDZ opcional. */
  usdz?: File;
  /** Capa do modelo. */
  posterUrl: string;
  /** Controle de disponibilidade de AR. */
  arHabilitado: boolean;
  /** Origem cadastrada do modelo. */
  origem: OrigemModelo;
  /** Crédito e licença do arquivo. */
  credito?: string;
};

/** Alteração explícita de arquivos ou opções na ficha do produto. */
type EdicaoModelo = {
  /** Sem modelo, o cadastro perde a referência anterior. */
  presente: boolean;
  /** GLB selecionado para substituição. */
  glb?: File;
  /** USDZ selecionado para substituição. */
  usdz?: File;
  /** Conserva o USDZ atual se outro arquivo não foi selecionado. */
  manterUsdz?: boolean;
  /** Pede a ativação de AR após a validação. */
  arHabilitado?: boolean;
  /** Confirmação expressa de teste físico. */
  confirmarAparelho?: boolean;
  /** Origem inicial do novo modelo. */
  origem?: OrigemModelo;
  /** Crédito de um novo modelo. */
  credito?: string;
};

/** Arquivos enviados junto da edição de produto. */
type ArquivosProduto = {
  /** Nova foto de capa. */
  foto?: File;
  /** Mudança do modelo ou de suas opções. */
  modelo?: EdicaoModelo;
};

/** Lê arquivos enviados com limite individual antes de abrir a transação. */
async function lerArquivoModelo(arquivo?: File) {
  if (arquivo === undefined) return undefined;
  if (!(arquivo instanceof Blob) || arquivo.size === 0 || arquivo.size > LIMITE_GLB_BYTES) {
    throw new Error("Envie GLB e USDZ com até 15 MB por arquivo.");
  }
  return new Uint8Array(await arquivo.arrayBuffer());
}

/** Lê o GLB enviado e o otimiza no servidor (antes da transação, que fica curta). */
async function lerGlbOtimizado(arquivo?: File) {
  const bytes = await lerArquivoModelo(arquivo);
  return bytes && (await otimizarGlb(bytes)).bytes;
}

/** Persiste a ficha e as referências de seus arquivos na mesma transação. */
export async function salvarProdutoComArquivos(slug: string, entrada: ProdutoEditavel, arquivos: ArquivosProduto, id?: string) {
  const { restauranteId, usuarioId } = await exigirAdminDe(slug);
  const textos = validarTextosProduto(entrada);
  const destino = id ?? randomUUID();
  const [imagem, glb, usdz] = await Promise.all([
    arquivos.foto ? prepararImagem(arquivos.foto) : undefined,
    lerGlbOtimizado(arquivos.modelo?.glb),
    lerArquivoModelo(arquivos.modelo?.usdz),
  ]);
  if (usdz) validarUploadUsdz(usdz);
  const descarte = novoDescarte();
  await gravarComDescarte(descarte, () => obterBanco().then((banco) => banco.transaction(async (tx) => {
    if (id !== undefined) {
      const [atual] = await tx.select({ id: produtos.id }).from(produtos)
        .where(and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId))).for("update");
      if (!atual) throw new Error("Produto não encontrado.");
    }
    const fotoUrl = imagem ? armazenamento.url(await salvarNovo(descarte, restauranteId, destino, "webp", imagem)) : entrada.fotoUrl;
    const salvo = await gravarProduto(tx, restauranteId, { ...entrada, ...textos, fotoUrl }, descarte, id, destino);
    if (arquivos.modelo) {
      await gravarModeloDaFicha(tx, restauranteId, usuarioId, salvo, arquivos.modelo, descarte, glb, usdz);
    }
  })));
  invalidar(slug);
  await descartarArquivos(descarte.anteriores);
}

/** Atualiza o modelo e trata confirmações de escala somente com as medidas validadas no servidor. */
async function gravarModeloDaFicha(
  tx: Transacao, restauranteId: string, usuarioId: string, produto: typeof produtos.$inferSelect,
  edicao: EdicaoModelo, descarte: Descarte, glb?: Uint8Array, usdz?: Uint8Array,
) {
  const filtro = and(eq(modelos3d.produtoId, produto.id), eq(modelos3d.restauranteId, restauranteId));
  if (!edicao.presente) {
    const removidos = await tx.delete(modelos3d).where(filtro).returning();
    descarte.anteriores.push(...removidos.flatMap((modelo) => arquivosDoModelo(modelo)));
    return;
  }
  const [anterior] = await tx.select().from(modelos3d).where(filtro);
  descarte.anteriores.push(...arquivosDoModelo(anterior));
  if (!glb && !anterior) throw new Error("Envie o GLB do produto.");
  const { larguraCm, profundidadeCm, alturaCm } = produto;
  if (larguraCm === null || profundidadeCm === null || alturaCm === null) throw new Error("Cadastre as medidas do produto.");
  const dimensoes = { larguraCm, profundidadeCm, alturaCm };
  const medidasArquivo = glb ? (await validarUploadGlb(glb, dimensoes)).medidasArquivo : anterior.medidasArquivo;
  const resultado = conferirDimensoes(medidasArquivo, dimensoes).status;
  const usdzExistente = edicao.manterUsdz ? anterior?.usdzChave : undefined;
  const temUsdz = Boolean(usdz || usdzExistente);
  const confirmado = edicao.confirmarAparelho === true && resultado === "validada-arquivo";
  if (edicao.confirmarAparelho && !confirmado) throw new Error("O GLB precisa ser compatível com as medidas cadastradas.");
  const validacaoEscala: ValidacaoEscala = confirmado ? "validada-aparelho" :
    temUsdz && resultado === "validada-arquivo" ? "pendente" : resultado;
  const arHabilitado = edicao.arHabilitado === true &&
    (validacaoEscala === "validada-arquivo" || validacaoEscala === "validada-aparelho");
  const glbChave = glb ? await salvarNovo(descarte, restauranteId, produto.id, "glb", glb) : anterior.glbChave;
  const usdzChave = usdz ? await salvarNovo(descarte, restauranteId, produto.id, "usdz", usdz) : usdzExistente ?? null;
  const agora = new Date();
  const mesmoArquivoConfirmado = confirmado && !glb && !usdz && usdzChave === anterior?.usdzChave;
  const valores = {
    glbChave, usdzChave, posterUrl: produto.fotoUrl, medidasArquivo, validacaoEscala, arHabilitado,
    origem: edicao.origem ?? anterior?.origem ?? "restaurante" as const, credito: edicao.credito ?? anterior?.credito ?? null,
    validadoAparelhoPor: confirmado ? mesmoArquivoConfirmado && anterior?.validadoAparelhoPor || usuarioId : null,
    validadoAparelhoEm: confirmado ? mesmoArquivoConfirmado && anterior?.validadoAparelhoEm || agora : null,
    atualizadoEm: agora,
  };
  await tx.insert(modelos3d).values({ ...valores, restauranteId, produtoId: produto.id })
    .onConflictDoUpdate({ target: modelos3d.produtoId, set: valores, setWhere: eq(modelos3d.restauranteId, restauranteId) });
}

/** Publica arquivos validados pelo servidor e reinicia a auditoria do modelo substituído. */
export async function salvarModelo(slug: string, produtoId: string, entrada: ModeloEditavel) {
  const { restauranteId } = await exigirAdminDe(slug);
  if (!(entrada.glb instanceof Blob) || entrada.usdz !== undefined && !(entrada.usdz instanceof Blob) ||
      entrada.glb.size > LIMITE_GLB_BYTES || (entrada.usdz?.size ?? 0) > LIMITE_GLB_BYTES) {
    throw new Error("Envie GLB e USDZ com até 15 MB por arquivo.");
  }
  const glb = (await otimizarGlb(new Uint8Array(await entrada.glb.arrayBuffer()))).bytes;
  const usdz = entrada.usdz && new Uint8Array(await entrada.usdz.arrayBuffer());
  const posterUrl = validarUrlImagem(entrada.posterUrl, restauranteId);
  if (usdz) validarUploadUsdz(usdz);
  const banco = await obterBanco();
  const descarte = novoDescarte();
  await gravarComDescarte(descarte, () => banco.transaction(async (tx) => {
    const [produto] = await tx.select().from(produtos)
      .where(and(eq(produtos.id, produtoId), eq(produtos.restauranteId, restauranteId))).for("update");
    if (!produto) throw new Error("Produto não encontrado.");
    const { larguraCm, profundidadeCm, alturaCm } = produto;
    if (larguraCm === null || profundidadeCm === null || alturaCm === null) throw new Error("Cadastre as medidas do produto.");
    const medidas = { larguraCm, profundidadeCm, alturaCm };
    const conferido = await validarUploadGlb(glb, medidas);
    if (entrada.arHabilitado && (usdz || conferido.validacaoEscala === "reprovada")) {
      throw new Error("AR exige escala conferida em todos os arquivos.");
    }
    const [anterior] = await tx.select().from(modelos3d)
      .where(and(eq(modelos3d.produtoId, produtoId), eq(modelos3d.restauranteId, restauranteId)));
    descarte.anteriores.push(...arquivosDoModelo(anterior));
    const glbChave = await salvarNovo(descarte, restauranteId, produtoId, "glb", glb);
    const usdzChave = usdz ? await salvarNovo(descarte, restauranteId, produtoId, "usdz", usdz) : null;
    // DECISÃO: com USDZ, a equivalência só é confirmada pela validação física explícita.
    const validacaoEscala: ValidacaoEscala =
      usdz && conferido.validacaoEscala === "validada-arquivo" ? "pendente" : conferido.validacaoEscala;
    const valores = {
      ...conferido, validacaoEscala, glbChave, usdzChave, posterUrl, origem: entrada.origem, credito: entrada.credito ?? null,
      arHabilitado: entrada.arHabilitado, validadoAparelhoPor: null, validadoAparelhoEm: null, atualizadoEm: new Date(),
    };
    await tx.insert(modelos3d).values({ ...valores, produtoId, restauranteId })
      .onConflictDoUpdate({ target: modelos3d.produtoId, set: valores, setWhere: eq(modelos3d.restauranteId, restauranteId) });
  }));
  invalidar(slug);
  await descartarArquivos(descarte.anteriores);
}

/** Liga ou desliga AR sobre um modelo previamente validado pelo servidor. */
export async function definirAr(slug: string, produtoId: string, habilitado: boolean) {
  const { restauranteId } = await exigirAdminDe(slug);
  const [modelo] = await (await obterBanco()).update(modelos3d).set({ arHabilitado: habilitado, atualizadoEm: new Date() })
    .where(and(eq(modelos3d.produtoId, produtoId), eq(modelos3d.restauranteId, restauranteId),
      habilitado ? inArray(modelos3d.validacaoEscala, ["validada-arquivo", "validada-aparelho"]) : undefined))
    .returning();
  if (!modelo) throw new Error("AR exige um modelo utilizável deste restaurante.");
  invalidar(slug);
}

/** Registra a conferência física de um modelo cujo GLB está compatível com o cadastro. */
export async function confirmarEscalaNoAparelho(slug: string, produtoId: string) {
  const { restauranteId, usuarioId } = await exigirAdminDe(slug);
  const banco = await obterBanco();
  await banco.transaction(async (tx) => {
    const [produto] = await tx.select().from(produtos)
      .where(and(eq(produtos.id, produtoId), eq(produtos.restauranteId, restauranteId))).for("update");
    const filtro = and(eq(modelos3d.produtoId, produtoId), eq(modelos3d.restauranteId, restauranteId));
    const [modelo] = await tx.select().from(modelos3d).where(filtro);
    if (!produto || !modelo || produto.larguraCm === null || produto.profundidadeCm === null || produto.alturaCm === null) {
      throw new Error("Produto sem modelo e medidas cadastrados.");
    }
    const { larguraCm, profundidadeCm, alturaCm } = produto;
    if (conferirDimensoes(modelo.medidasArquivo, { larguraCm, profundidadeCm, alturaCm }).status === "reprovada") {
      throw new Error("O GLB precisa ser compatível com as medidas cadastradas.");
    }
    const agora = new Date();
    await tx.update(modelos3d).set({
      validacaoEscala: "validada-aparelho", validadoAparelhoPor: usuarioId, validadoAparelhoEm: agora, atualizadoEm: agora,
    }).where(filtro);
  });
  invalidar(slug);
}
