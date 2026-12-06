// @vitest-environment node

import "server-only";
import { access, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { zipArmazenado } from "../../test/zip-armazenado";
import { chaveDoArquivo, descartarArquivos } from "../armazenamento/limpeza";
import { armazenamento } from "../armazenamento/local";
import { criarSessao } from "../auth/sessao";
import { gerarHashSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, membros, restaurantes, usuarios } from "../db/schema";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { excluirProduto, lerPainel, salvarIdentidade, salvarModelo, salvarProduto, salvarProdutoComArquivos } from "./painel";

const cookie = vi.hoisted(() => ({ valor: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => cookie.valor ? { value: cookie.valor } : undefined,
    set: (_nome: string, valor: string) => { cookie.valor = valor; },
    delete: () => { cookie.valor = undefined; },
  }),
}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), updateTag: vi.fn() }));

const disco = vi.hoisted(() => ({ raiz: "" }));
vi.mock("../armazenamento/local", async (carregarOriginal) => {
  const original = await carregarOriginal<typeof import("../armazenamento/local")>();
  disco.raiz = await mkdtemp(resolve(".arquivos-limpeza-"));
  return { ...original, armazenamento: original.criarArmazenamentoLocal(disco.raiz) };
});

const slug = "casa-limpeza";
const identidade = { nome: "Casa Limpeza", logoUrl: "/logo.svg", tema: TEMA_PADRAO, publicado: true, avaliacaoGoogleUrl: null };
const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };
let admin: string;
let restaurante: string;
let categoria: string;

beforeAll(async () => {
  const banco = await obterBanco();
  const [casa] = await banco.insert(restaurantes).values({ ...identidade, slug }).returning();
  restaurante = casa.id;
  const [usuario] = await banco.insert(usuarios).values({
    nome: "Admin", email: "admin@limpeza.test", senhaHash: await gerarHashSenha("Senha de teste"),
  }).returning();
  admin = usuario.id;
  await banco.insert(membros).values({ usuarioId: admin, restauranteId: restaurante });
  const [pratos] = await banco.insert(categorias).values({ restauranteId: restaurante, slug: "pratos", nome: "Pratos", publicado: true }).returning();
  categoria = pratos.id;
});
beforeEach(async () => {
  await criarSessao(admin);
});
afterAll(async () => {
  await fecharBanco();
  if (disco.raiz) await rm(disco.raiz, { recursive: true, force: true });
});

/** Diz se a chave ainda está no disco do teste. */
async function existe(chave: string | null | undefined) {
  if (!chave) return false;
  return access(join(disco.raiz, chave)).then(() => true, () => false);
}

/** Imagem PNG pequena; cores diferentes geram chaves diferentes. */
async function imagem(cor: string) {
  return new File([Uint8Array.from(await sharp({ create: { width: 8, height: 8, channels: 3, background: cor } }).png().toBuffer())], "foto.png");
}

/** GLB de demonstração lido do repositório. */
async function glb(nome: "prato-teste-28cm" | "abacate") {
  return new File([Uint8Array.from(await readFile(`public/modelos/demo/${nome}.glb`))], `${nome}.glb`);
}

/** Entrada mínima de um produto da categoria de teste. */
function produto(slugProduto: string, fotoUrl = "/foto.png") {
  return { categoriaId: categoria, slug: slugProduto, nome: slugProduto, descricao: "Descrição de teste", precoCentavos: 100, fotoUrl, dimensoes: medidas };
}

/** Lê do painel a linha atual de um produto pelo slug. */
async function linha(slugProduto: string) {
  const item = (await lerPainel(slug)).produtos.find(({ produtos: p }) => p.slug === slugProduto);
  if (!item) throw new Error(`Produto ${slugProduto} não encontrado.`);
  return { ...item.produtos, modelo: item.modelos_3d };
}

describe("chaveDoArquivo", () => {
  it("aceita chave e URL de entrega, inclusive com consulta, e ignora o resto", () => {
    const chave = `${"1".repeat(8)}-1111-4111-8111-${"1".repeat(12)}/${"2".repeat(8)}-2222-4222-8222-${"2".repeat(12)}/${"a".repeat(64)}.webp`;
    expect(chaveDoArquivo(chave)).toBe(chave);
    expect(chaveDoArquivo(`/arquivos/${chave}?v=2#topo`)).toBe(chave);
    for (const valor of [null, undefined, "", "/foto.png", "https://exemplo.test/x.png", "/arquivos/../segredo"]) {
      expect(chaveDoArquivo(valor)).toBeNull();
    }
  });
});

describe("limpeza de arquivos do painel", () => {
  it("apaga a foto trocada só quando nenhum produto a usa mais e mantém o reenvio do mesmo arquivo", async () => {
    await salvarProdutoComArquivos(slug, produto("foto-a"), { foto: await imagem("#aa0000") });
    const a = await linha("foto-a");
    const primeira = chaveDoArquivo(a.fotoUrl)!;
    expect(await existe(primeira)).toBe(true);
    // Outro produto do restaurante reaproveita a mesma foto.
    const b = await salvarProduto(slug, produto("foto-b", a.fotoUrl));
    await salvarProdutoComArquivos(slug, produto("foto-a"), { foto: await imagem("#00aa00") }, a.id);
    const segunda = chaveDoArquivo((await linha("foto-a")).fotoUrl)!;
    expect(segunda).not.toBe(primeira);
    expect(await existe(primeira)).toBe(true);
    await salvarProduto(slug, produto("foto-b"), b.id);
    expect(await existe(primeira)).toBe(false);
    // O mesmo arquivo gera a mesma chave: continua em uso, não pode sumir.
    await salvarProdutoComArquivos(slug, produto("foto-a"), { foto: await imagem("#00aa00") }, a.id);
    expect(chaveDoArquivo((await linha("foto-a")).fotoUrl)).toBe(segunda);
    expect(await existe(segunda)).toBe(true);
    await excluirProduto(slug, a.id);
    expect(await existe(segunda)).toBe(false);
  });

  it("apaga GLB e USDZ substituídos, o modelo removido e os arquivos do produto excluído", async () => {
    const criado = await salvarProduto(slug, produto("modelo"));
    const usdz = new File([zipArmazenado("prato.usda").bytes], "prato.usdz");
    await salvarModelo(slug, criado.id, { glb: await glb("prato-teste-28cm"), usdz, arHabilitado: false, origem: "modelagem", posterUrl: "/foto.png" });
    const inicial = (await linha("modelo")).modelo!;
    expect(await existe(inicial.glbChave)).toBe(true);
    expect(await existe(inicial.usdzChave)).toBe(true);
    // Mesmo GLB de novo, sem USDZ: o GLB fica, o USDZ sai.
    await salvarModelo(slug, criado.id, { glb: await glb("prato-teste-28cm"), arHabilitado: false, origem: "modelagem", posterUrl: "/foto.png" });
    expect((await linha("modelo")).modelo!.glbChave).toBe(inicial.glbChave);
    expect(await existe(inicial.glbChave)).toBe(true);
    expect(await existe(inicial.usdzChave)).toBe(false);
    // Troca pela ficha: o GLB antigo sai.
    await salvarProdutoComArquivos(slug, produto("modelo"), { modelo: { presente: true, glb: await glb("abacate") } }, criado.id);
    const trocado = (await linha("modelo")).modelo!;
    expect(trocado.glbChave).not.toBe(inicial.glbChave);
    expect(await existe(inicial.glbChave)).toBe(false);
    // Remoção do modelo na ficha.
    await salvarProdutoComArquivos(slug, produto("modelo"), { modelo: { presente: false } }, criado.id);
    expect(await existe(trocado.glbChave)).toBe(false);
    // Exclusão do produto leva o modelo em cascata e os arquivos junto.
    await salvarModelo(slug, criado.id, { glb: await glb("prato-teste-28cm"), usdz, arHabilitado: false, origem: "modelagem", posterUrl: "/foto.png" });
    const final = (await linha("modelo")).modelo!;
    await excluirProduto(slug, criado.id);
    expect(await existe(final.glbChave)).toBe(false);
    expect(await existe(final.usdzChave)).toBe(false);
  });

  it("apaga o logo trocado e o logo substituído por um caminho fixo", async () => {
    await salvarIdentidade(slug, identidade, await imagem("#0000aa"));
    const primeiro = chaveDoArquivo((await lerPainel(slug)).identidade.logoUrl)!;
    expect(await existe(primeiro)).toBe(true);
    await salvarIdentidade(slug, identidade, await imagem("#aaaa00"));
    const segundo = chaveDoArquivo((await lerPainel(slug)).identidade.logoUrl)!;
    expect(await existe(primeiro)).toBe(false);
    expect(await existe(segundo)).toBe(true);
    await salvarIdentidade(slug, identidade);
    expect(await existe(segundo)).toBe(false);
  });

  it("apaga os arquivos novos de uma gravação desfeita, sem tocar nos que já estavam em uso", async () => {
    await salvarProdutoComArquivos(slug, produto("desfeito"), { foto: await imagem("#aa00aa") });
    const atual = await linha("desfeito");
    const pasta = join(disco.raiz, restaurante, atual.id);
    const antes = (await readdir(pasta)).sort();
    const quebrado = { presente: true, glb: new File(["inválido"], "quebrado.glb") };
    // Foto nova + GLB inválido: a transação volta e a foto nova sai do disco.
    await expect(salvarProdutoComArquivos(slug, produto("desfeito"), { foto: await imagem("#00aaaa"), modelo: quebrado }, atual.id))
      .rejects.toThrow(/GLB inválido/);
    expect((await readdir(pasta)).sort()).toEqual(antes);
    // Reenvio da foto atual que falha: a chave já referenciada fica.
    await expect(salvarProdutoComArquivos(slug, produto("desfeito"), { foto: await imagem("#aa00aa"), modelo: quebrado }, atual.id))
      .rejects.toThrow(/GLB inválido/);
    expect(await existe(chaveDoArquivo(atual.fotoUrl))).toBe(true);
    await excluirProduto(slug, atual.id);
  });

  it("não desfaz o salvamento quando o armazenamento falha ao apagar", async () => {
    await salvarProdutoComArquivos(slug, produto("falha"), { foto: await imagem("#555555") });
    const atual = await linha("falha");
    const remover = vi.spyOn(armazenamento, "remover").mockRejectedValueOnce(new Error("rede"));
    const erro = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      await expect(excluirProduto(slug, atual.id)).resolves.toBeUndefined();
      expect((await lerPainel(slug)).produtos.some(({ produtos: p }) => p.id === atual.id)).toBe(false);
      expect(remover).toHaveBeenCalledWith([chaveDoArquivo(atual.fotoUrl)]);
      expect(erro).toHaveBeenCalledWith(expect.stringContaining("apagar"), [chaveDoArquivo(atual.fotoUrl)], expect.any(Error));
      // O arquivo fica órfão, mas uma nova tentativa limpa.
      await descartarArquivos([atual.fotoUrl]);
      expect(await existe(chaveDoArquivo(atual.fotoUrl))).toBe(false);
    } finally {
      remover.mockRestore();
      erro.mockRestore();
    }
  });
});
