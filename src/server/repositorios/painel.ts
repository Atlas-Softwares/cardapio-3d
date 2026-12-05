"use server";

import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { validarLinkAvaliacao } from "../../features/cardapio/models/avaliacao";
import type { TemaRestaurante } from "../../features/cardapio/models/restaurante";
import { normalizarCor, TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { conferirDimensoes } from "../../features/modelos-3d/models/escala";
import { LIMITE_GLB_BYTES } from "../../features/modelos-3d/models/arquivo";
import type { DimensoesFisicas, OrigemModelo, ValidacaoEscala } from "../../shared/types/modelo-3d";
import { armazenamento } from "../armazenamento/local";
import { exigirAdminDe } from "../auth/sessao";
import { obterBanco } from "../db/cliente";
import { categorias, modelos3d, produtos, restaurantes } from "../db/schema";
import { validarUploadGlb, validarUploadUsdz } from "../modelos/validar-upload";

/** Campos editáveis de uma categoria. */
type CategoriaEditavel = Pick<typeof categorias.$inferInsert, "slug" | "nome" | "ordem" | "publicado">;

/** Campos editáveis de um produto, com medidas opcionais para itens sem modelo. */
type ProdutoEditavel = Pick<typeof produtos.$inferInsert,
  "categoriaId" | "slug" | "nome" | "descricao" | "precoCentavos" | "fotoUrl" | "fotoDescricao" | "fotoIlustrativa" | "publicado"> & {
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
};

/** Invalida as leituras públicas do restaurante após uma mutação. */
function invalidar(slug: string) {
  updateTag(`restaurante:${slug}`);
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
function validarUrlImagem(valor: string) {
  if (typeof valor !== "string" || /[\\\s]/u.test(valor)) throw new Error("URL de imagem inválida.");
  if (valor.startsWith("/") && !valor.startsWith("//")) return valor;
  const url = new URL(valor);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("URL de imagem inválida.");
  return url.href;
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

/** Cria ou atualiza uma categoria do restaurante autorizado. */
export async function salvarCategoria(slug: string, entrada: CategoriaEditavel, id?: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  validarSlug(entrada.slug);
  const valores = { slug: entrada.slug, nome: entrada.nome, ordem: entrada.ordem, publicado: entrada.publicado };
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
  const [excluida] = await (await obterBanco()).delete(categorias)
    .where(and(eq(categorias.id, id), eq(categorias.restauranteId, restauranteId))).returning();
  if (!excluida) throw new Error("Categoria não encontrada.");
  invalidar(slug);
}

/** Cria ou atualiza um produto, invalidando a escala e desligando AR se as medidas mudarem. */
export async function salvarProduto(slug: string, entrada: ProdutoEditavel, id?: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  validarSlug(entrada.slug);
  if (!Number.isInteger(entrada.precoCentavos) || entrada.precoCentavos < 0) throw new Error("Preço inválido.");
  const medidas = entrada.dimensoes;
  if (medidas) validarMedidas(medidas);
  const valores = {
    categoriaId: entrada.categoriaId, slug: entrada.slug, nome: entrada.nome, descricao: entrada.descricao,
    precoCentavos: entrada.precoCentavos, fotoUrl: validarUrlImagem(entrada.fotoUrl), fotoDescricao: entrada.fotoDescricao,
    fotoIlustrativa: entrada.fotoIlustrativa, publicado: entrada.publicado,
    larguraCm: medidas === undefined ? undefined : medidas?.larguraCm ?? null,
    profundidadeCm: medidas === undefined ? undefined : medidas?.profundidadeCm ?? null,
    alturaCm: medidas === undefined ? undefined : medidas?.alturaCm ?? null,
  };
  const banco = await obterBanco();
  const produto = await banco.transaction(async (tx) => {
    const [categoria] = await tx.select({ id: categorias.id }).from(categorias)
      .where(and(eq(categorias.id, valores.categoriaId), eq(categorias.restauranteId, restauranteId)));
    if (!categoria) throw new Error("Categoria não encontrada.");
    if (id === undefined) {
      const [criado] = await tx.insert(produtos).values({ ...valores, restauranteId }).returning();
      return criado;
    }
    const filtro = and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId));
    const [atual] = await tx.select().from(produtos).where(filtro).for("update");
    if (!atual) throw new Error("Produto não encontrado.");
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
  });
  invalidar(slug);
  return produto;
}

/** Exclui o produto e retira as referências públicas aos arquivos associados. */
export async function excluirProduto(slug: string, id: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const [excluido] = await (await obterBanco()).delete(produtos)
    .where(and(eq(produtos.id, id), eq(produtos.restauranteId, restauranteId))).returning();
  if (!excluido) throw new Error("Produto não encontrado.");
  invalidar(slug);
}

/** Atualiza a identidade e valida o link de avaliação no servidor. */
export async function salvarIdentidade(slug: string, entrada: IdentidadeEditavel) {
  const { restauranteId } = await exigirAdminDe(slug);
  const avaliacaoGoogleUrl = validarLinkAvaliacao(entrada.avaliacaoGoogleUrl);
  if (entrada.avaliacaoGoogleUrl !== null && !avaliacaoGoogleUrl) throw new Error("Informe um link HTTPS de avaliação do Google.");
  const tema = {
    primaria: normalizarCor(entrada.tema.primaria, TEMA_PADRAO.primaria),
    secundaria: normalizarCor(entrada.tema.secundaria, TEMA_PADRAO.secundaria),
    fundo: normalizarCor(entrada.tema.fundo, TEMA_PADRAO.fundo),
    texto: normalizarCor(entrada.tema.texto, TEMA_PADRAO.texto),
  };
  await (await obterBanco()).update(restaurantes).set({
    nome: entrada.nome, logoUrl: validarUrlImagem(entrada.logoUrl), tema, avaliacaoGoogleUrl, publicado: entrada.publicado,
  }).where(eq(restaurantes.id, restauranteId));
  invalidar(slug);
  updateTag("restaurantes");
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

/** Publica arquivos validados pelo servidor e reinicia a auditoria do modelo substituído. */
export async function salvarModelo(slug: string, produtoId: string, entrada: ModeloEditavel) {
  const { restauranteId } = await exigirAdminDe(slug);
  if (!(entrada.glb instanceof Blob) || entrada.usdz !== undefined && !(entrada.usdz instanceof Blob) ||
      entrada.glb.size > LIMITE_GLB_BYTES || (entrada.usdz?.size ?? 0) > LIMITE_GLB_BYTES) {
    throw new Error("Envie GLB e USDZ com até 15 MB por arquivo.");
  }
  const glb = new Uint8Array(await entrada.glb.arrayBuffer());
  const usdz = entrada.usdz && new Uint8Array(await entrada.usdz.arrayBuffer());
  const posterUrl = validarUrlImagem(entrada.posterUrl);
  if (usdz) validarUploadUsdz(usdz);
  const banco = await obterBanco();
  await banco.transaction(async (tx) => {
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
    const glbChave = await armazenamento.salvar(restauranteId, produtoId, "glb", glb);
    const usdzChave = usdz ? await armazenamento.salvar(restauranteId, produtoId, "usdz", usdz) : null;
    // DECISÃO: com USDZ, a equivalência só é confirmada pela validação física explícita.
    const validacaoEscala: ValidacaoEscala =
      usdz && conferido.validacaoEscala === "validada-arquivo" ? "pendente" : conferido.validacaoEscala;
    const valores = {
      ...conferido, validacaoEscala, glbChave, usdzChave, posterUrl, origem: entrada.origem, credito: entrada.credito ?? null,
      arHabilitado: entrada.arHabilitado, validadoAparelhoPor: null, validadoAparelhoEm: null, atualizadoEm: new Date(),
    };
    await tx.insert(modelos3d).values({ ...valores, produtoId, restauranteId })
      .onConflictDoUpdate({ target: modelos3d.produtoId, set: valores, setWhere: eq(modelos3d.restauranteId, restauranteId) });
  });
  invalidar(slug);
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
