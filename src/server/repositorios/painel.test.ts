// @vitest-environment node

import "server-only";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { eq, like } from "drizzle-orm";
import { updateTag } from "next/cache";
import { NextRequest } from "next/server";
import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../app/arquivos/[...chave]/route";
import { editarPainel } from "../../features/admin/services/acoes-painel";
import { entrarNoPainel, sairDoPainel } from "../../features/admin/services/acoes-sessao";
import { proxy } from "../../proxy";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { MARCA_PRATO_DA_FOTO } from "../../features/modelos-3d/models/leitura-arquivo";
import { zipArmazenado } from "../../test/zip-armazenado";
import { armazenamento, interpretarChave } from "../armazenamento/local";
import { arquivoAdministrado, arquivoPublicado } from "../armazenamento/publicacao";
import { entrar, sair } from "../auth/login";
import { criarSessao, encerrarSessao, lerSessao } from "../auth/sessao";
import { COOKIE_SESSAO } from "../auth/sessao";
import { gerarHashSenha, verificarSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { LIMITE_ENVIOS_HORA } from "../auth/limite-envios";
import { categorias, membros, modelos3d, produtos, restaurantes, sessoes, tentativasLogin, usuarios } from "../db/schema";
import { listarCategorias, listarProdutos, listarRestaurantes, obterProduto, obterRestaurante } from "./cardapio";
import { confirmarEscalaNoAparelho, definirAr, excluirCategoria, excluirProduto, lerPainel, salvarCategoria, salvarIdentidade, salvarModelo, salvarProduto, salvarProdutoComArquivos } from "./painel";

const cookie = vi.hoisted(() => ({
  valor: undefined as string | undefined,
  set: vi.fn((_nome: string, valor: string) => { cookie.valor = valor; }),
  delete: vi.fn(() => { cookie.valor = undefined; }),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => cookie.valor ? { value: cookie.valor } : undefined,
    set: cookie.set,
    delete: cookie.delete,
  }),
}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), updateTag: vi.fn() }));
const navega = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: navega.redirect }));

const disco = vi.hoisted(() => ({ raiz: "" }));
vi.mock("../armazenamento/local", async (carregarOriginal) => {
  const original = await carregarOriginal<typeof import("../armazenamento/local")>();
  disco.raiz = await mkdtemp(resolve(".arquivos-teste-"));
  return { ...original, armazenamento: original.criarArmazenamentoLocal(disco.raiz) };
});

const identidade = { nome: "Casa A", logoUrl: "/logo.svg", tema: TEMA_PADRAO, publicado: true, avaliacaoGoogleUrl: null };
const senha = "Senha de teste";
let adminA: string;
let restauranteA: string;
let categoriaA: string;
let categoriaB: string;
let produtoA: string;

/** Popula o PGlite em memória com um admin e dois restaurantes. */
beforeAll(async () => {
  const banco = await obterBanco();
  const [a, b] = await banco.insert(restaurantes).values([
    { ...identidade, slug: "casa-a" },
    { ...identidade, slug: "casa-b", publicado: false },
  ]).returning();
  restauranteA = a.id;
  const [admin] = await banco.insert(usuarios).values({
    nome: "Admin A", email: "admin@casa-a.test", senhaHash: await gerarHashSenha(senha),
  }).returning();
  adminA = admin.id;
  await banco.insert(membros).values({ usuarioId: admin.id, restauranteId: a.id });
  const [catA, catB, oculta] = await banco.insert(categorias).values([
    { restauranteId: a.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: b.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: a.id, slug: "oculta", nome: "Oculta" },
  ]).returning();
  categoriaA = catA.id;
  categoriaB = catB.id;
  const base = { restauranteId: a.id, categoriaId: catA.id, nome: "Prato", descricao: "", precoCentavos: 100, fotoUrl: "/foto.png" };
  const [prato] = await banco.insert(produtos).values([
    { ...base, slug: "prato", publicado: true, larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    { ...base, slug: "rascunho" },
    { ...base, categoriaId: oculta.id, slug: "categoria-oculta", publicado: true },
    { ...base, restauranteId: b.id, categoriaId: catB.id, slug: "prato", publicado: true },
  ]).returning();
  produtoA = prato.id;
});

beforeEach(() => { cookie.valor = undefined; });
afterAll(async () => {
  await fecharBanco();
  if (disco.raiz) await rm(disco.raiz, { recursive: true, force: true });
});

describe("sessão e senha", () => {
  it("usa salt novo, rejeita senha errada e compara o hash correto", async () => {
    const hash = await gerarHashSenha(senha);
    expect(await gerarHashSenha(senha)).not.toBe(hash);
    await expect(verificarSenha(senha, hash)).resolves.toBe(true);
    await expect(verificarSenha("errada", hash)).resolves.toBe(false);
    await expect(verificarSenha(senha, "inválido")).resolves.toBe(false);
  });

  it("configura o cookie, armazena apenas hash e revoga a sessão no logout", async () => {
    await entrar(" Admin@CASA-A.Test ", senha);
    const token = cookie.valor;
    expect(token).toBeTruthy();
    expect(cookie.set).toHaveBeenCalledWith("cardapio_sessao", token, expect.objectContaining({
      httpOnly: true, sameSite: "lax", maxAge: 604800, path: "/",
    }));
    const sessao = await lerSessao();
    expect(sessao?.usuarioId).toBe(adminA);
    const linhas = await (await obterBanco()).select().from(sessoes).where(eq(sessoes.usuarioId, adminA));
    expect(linhas.some((linha) => linha.tokenHash === token)).toBe(false);
    await encerrarSessao();
    cookie.valor = token;
    await expect(lerSessao()).resolves.toBeNull();
  });

  it("recusa uma sessão expirada mesmo com o cookie presente", async () => {
    await criarSessao(adminA);
    await (await obterBanco()).update(sessoes).set({ expiraEm: new Date(0) }).where(eq(sessoes.usuarioId, adminA));
    expect(cookie.valor).toBeTruthy();
    await expect(lerSessao()).resolves.toBeNull();
  });

  it("integra login e logout do painel ao proxy e à sessão ativa do banco", async () => {
    const entrada = new NextRequest("https://cardapio.test/painel/entrar");
    expect((await proxy(entrada)).headers.get("x-middleware-next")).toBe("1");
    const formulario = new FormData();
    formulario.set("email", "admin@casa-a.test");
    formulario.set("senha", "incorreta");
    await expect(entrarNoPainel("", formulario)).resolves.toBe("E-mail ou senha inválidos.");
    expect(cookie.valor).toBeUndefined();
    formulario.set("senha", senha);
    await entrarNoPainel("", formulario);
    const requisicao = new NextRequest("https://cardapio.test/painel", {
      headers: { cookie: `${COOKIE_SESSAO}=${cookie.valor}` },
    });
    expect(navega.redirect).toHaveBeenCalledWith("/painel");
    expect((await proxy(requisicao)).headers.get("x-middleware-next")).toBe("1");
    await sairDoPainel();
    expect(navega.redirect).toHaveBeenCalledWith("/painel/entrar");
    expect((await proxy(requisicao)).headers.get("location")).toBe("https://cardapio.test/painel/entrar");
  });

  it("limita a sexta tentativa de login por e-mail", async () => {
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      await expect(entrar("inexistente@casa-a.test", senha)).rejects.toThrow(/credenciais/i);
    }
    await expect(entrar("inexistente@casa-a.test", senha)).rejects.toThrow(/limite/i);
  });
});

describe("painel", () => {
  it("isola leitura, escrita por slug e escrita por identificador", async () => {
    await expect(lerPainel("casa-a")).rejects.toThrow(/acesso/i);
    await criarSessao(adminA);
    await expect(lerPainel("casa-a")).resolves.toMatchObject({ identidade: { id: restauranteA } });
    await expect(lerPainel("casa-b")).rejects.toThrow(/acesso/i);
    await expect(salvarCategoria("casa-b", { slug: "nova", nome: "Nova" })).rejects.toThrow(/acesso/i);
    await expect(salvarCategoria("casa-a", { slug: "nova", nome: "Nova" }, categoriaB)).rejects.toThrow(/categoria/i);
    await expect(salvarProduto("casa-a", {
      categoriaId: categoriaB, slug: "novo", nome: "Novo", descricao: "Descrição de teste", precoCentavos: 100, fotoUrl: "/foto.png",
    })).rejects.toThrow(/categoria/i);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("aceita apenas HTTPS em domínio permitido no link de avaliação", async () => {
    await criarSessao(adminA);
    for (const link of ["http://g.page/r/1/review", "https://example.invalid/review"]) {
      await expect(salvarIdentidade("casa-a", { ...identidade, avaliacaoGoogleUrl: link })).rejects.toThrow(/HTTPS/);
    }
    const link = "https://g.page/r/1/review";
    await salvarIdentidade("casa-a", { ...identidade, avaliacaoGoogleUrl: link });
    await expect(obterRestaurante("casa-a")).resolves.toMatchObject({ avaliacaoGoogleUrl: link });
    expect(updateTag).toHaveBeenCalledWith("restaurante:casa-a");
    expect(updateTag).toHaveBeenCalledWith("restaurantes");
  });

  it("salva, mantém e apaga o horário de funcionamento; recusa horário inválido", async () => {
    await criarSessao(adminA);
    const horarios = [null, ...Array(6).fill({ abre: "18:00", fecha: "02:00" })];
    await salvarIdentidade("casa-a", { ...identidade, horarios });
    await expect(obterRestaurante("casa-a")).resolves.toMatchObject({ horarios });
    // Ausente mantém o que estava (ex.: salvar sem mexer no horário).
    await salvarIdentidade("casa-a", { ...identidade });
    await expect(obterRestaurante("casa-a")).resolves.toMatchObject({ horarios });
    await expect(salvarIdentidade("casa-a", { ...identidade, horarios: [{ abre: "25:00", fecha: "02:00" }] }))
      .rejects.toThrow(/^Horário inválido/);
    await expect(salvarIdentidade("casa-a", { ...identidade, horarios: [...horarios.slice(1), { abre: "1", fecha: "2" }] }))
      .rejects.toThrow(/^Horário inválido em sábado/);
    await salvarIdentidade("casa-a", { ...identidade, horarios: null });
    const restaurante = await obterRestaurante("casa-a");
    expect(restaurante?.horarios).toBeUndefined();
  });

  it("exige GLB utilizável para AR e registra validação física explícita", async () => {
    await criarSessao(adminA);
    await expect(definirAr("casa-a", produtoA, true)).rejects.toThrow(/modelo utilizável/);
    const bytes = Uint8Array.from(await readFile("public/modelos/demo/prato-teste-28cm.glb"));
    const entrada = { glb: new File([bytes], "modelo.glb"), arHabilitado: true, origem: "modelagem" as const, posterUrl: "/foto.png" };
    await salvarModelo("casa-a", produtoA, entrada);
    const publico = await obterProduto("casa-a", "prato");
    expect(publico?.modelo).toMatchObject({ validacaoEscala: "validada-arquivo", arHabilitado: true });
    const chave = publico!.modelo!.glbUrl.replace("/arquivos/", "");
    expect(interpretarChave(chave)).toEqual({ restauranteId: restauranteA, produtoId: produtoA, extensao: "glb" });
    await expect(arquivoPublicado(chave)).resolves.toBeTruthy();
    const requisicao = new Request(`https://cardapio.test/arquivos/${chave}`);
    const contexto = { params: Promise.resolve({ chave: chave.split("/") }) };
    const resposta = await GET(requisicao, contexto);
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("Content-Type")).toBe("model/gltf-binary");
    expect(resposta.headers.get("Cache-Control")).toContain("immutable");
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(bytes);

    await confirmarEscalaNoAparelho("casa-a", produtoA);
    const banco = await obterBanco();
    const [modelo] = await banco.select().from(modelos3d).where(eq(modelos3d.produtoId, produtoA));
    expect(modelo).toMatchObject({ validacaoEscala: "validada-aparelho", validadoAparelhoPor: adminA, validadoAparelhoEm: expect.any(Date) });

    const produto = { categoriaId: categoriaA, slug: "prato", nome: "Prato", descricao: "Descrição de teste", precoCentavos: 100, fotoUrl: "/foto.png" };
    await salvarProduto("casa-a", { ...produto, dimensoes: { larguraCm: 40, profundidadeCm: 28, alturaCm: 2.5 } }, produtoA);
    await expect(definirAr("casa-a", produtoA, true)).rejects.toThrow(/modelo utilizável/);
    await expect(salvarModelo("casa-a", produtoA, entrada)).rejects.toThrow(/escala conferida/);
    await expect(obterProduto("casa-a", "prato")).resolves.toMatchObject({ modelo: { validacaoEscala: "reprovada", arHabilitado: false } });

    await salvarProduto("casa-a", { ...produto, publicado: false }, produtoA);
    await expect(arquivoPublicado(chave)).resolves.toBeNull();
    const previa = await GET(requisicao, contexto);
    expect(previa.status).toBe(200);
    expect(previa.headers.get("Cache-Control")).toBe("private, no-store");
    const token = cookie.valor;
    cookie.valor = undefined;
    expect((await GET(requisicao, contexto)).status).toBe(404);
    cookie.valor = token;
    await salvarProduto("casa-a", { ...produto, publicado: true }, produtoA);
  });
});

describe("ações integradas do painel", () => {
  it("recusa dados incompletos do produto sem publicar um cadastro parcial", async () => {
    await criarSessao(adminA);
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "produto-incompleto", nome: "Produto incompleto",
      descricao: "Descrição de teste", precoCentavos: 100, foto: { url: "", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    };
    await expect(editarPainel("casa-a", { tipo: "produto", id: idAusente, valor })).resolves.toEqual({ erro: "Produto indisponível." });
    for (const [alteracoes, erro] of [
      [{ categoriaSlug: "ausente" }, "Selecione uma categoria do restaurante."],
      [{ nome: " " }, "Informe nome e descrição válidos."],
      [{ descricao: " " }, "Informe nome e descrição válidos."],
      [{ dimensoes: undefined }, "Informe as três medidas físicas."],
      [{}, "Selecione uma foto de capa."],
    ] as const) {
      await expect(editarPainel("casa-a", { tipo: "produto", valor: { ...valor, ...alteracoes } })).resolves.toEqual({ erro });
    }
    await expect(obterProduto("casa-a", "produto-incompleto")).resolves.toBeNull();
  });

  it("recusa nome vazio ou acima de 80 caracteres na criação e na edição de categoria", async () => {
    await criarSessao(adminA);
    const erro = { erro: "Informe um nome válido para a categoria." };
    for (const nome of ["   ", "a".repeat(81)]) {
      await expect(editarPainel("casa-a", { tipo: "categoria", nome })).resolves.toEqual(erro);
      await expect(editarPainel("casa-a", { tipo: "categoria", id: categoriaA, nome })).resolves.toEqual(erro);
    }
    const estado = await lerPainel("casa-a");
    expect(estado.categorias.find(({ id }) => id === categoriaA)).toMatchObject({ nome: "Pratos", slug: "pratos" });
    expect(estado.categorias).toHaveLength(2);
  });

  it("valida o nome da identidade e preserva o logo e o estado de publicação ao salvar", async () => {
    await criarSessao(adminA);
    const atual = (await lerPainel("casa-a")).identidade;
    const valor = { slug: "casa-a", nome: " ", logo: atual.logoUrl, tema: atual.tema };
    await expect(editarPainel("casa-a", { tipo: "identidade", valor })).resolves.toEqual({ erro: "Informe um nome de até 100 caracteres." });
    const nome = atual.nome;
    const resultado = await editarPainel("casa-a", { tipo: "identidade", valor: {
      ...valor, nome: ` ${nome} `, avaliacaoGoogleUrl: atual.avaliacaoGoogleUrl ?? undefined,
    } });
    expect(resultado.dados?.restaurante.nome).toBe(nome);
    expect((await lerPainel("casa-a")).identidade).toMatchObject({
      logoUrl: atual.logoUrl, publicado: atual.publicado, avaliacaoGoogleUrl: atual.avaliacaoGoogleUrl,
    });
  });

  it("rejeita edição fora do restaurante e faz CRUD de categoria no banco", async () => {
    await criarSessao(adminA);
    await expect(editarPainel("casa-b", { tipo: "categoria", nome: "Extra" })).resolves.toMatchObject({ erro: "Acesso administrativo negado." });
    const criada = await editarPainel("casa-a", { tipo: "categoria", nome: "Extra" });
    const categoria = criada.dados?.categorias.find(({ slug }) => slug === "extra");
    expect(categoria?.nome).toBe("Extra");
    const movida = await editarPainel("casa-a", { tipo: "ordenar-categoria", id: categoria!.id, sentido: -1 });
    expect(movida.dados?.categorias.at(-2)?.id).toBe(categoria?.id);
    const renomeada = await editarPainel("casa-a", { tipo: "categoria", id: categoria!.id, nome: "Extra nova" });
    expect(renomeada.dados?.categorias.find(({ id }) => id === categoria!.id)?.nome).toBe("Extra nova");
    const excluida = await editarPainel("casa-a", { tipo: "excluir-categoria", id: categoria!.id });
    expect(excluida.dados?.categorias.some(({ id }) => id === categoria!.id)).toBe(false);
  });

  it("grava a capa e o GLB validados, desfaz uma edição inválida e permite remover o modelo", async () => {
    await criarSessao(adminA);
    const foto = new File([Uint8Array.from(await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#446644" },
    }).png().toBuffer())], "capa.png");
    const glb = new File([Uint8Array.from(await readFile("public/modelos/demo/prato-teste-28cm.glb"))], "prato.glb");
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "produto-integrado", nome: "Produto integrado",
      descricao: "Cadastro de teste", precoCentavos: 100, foto: { url: "", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    };
    const salvo = await editarPainel("casa-a", { tipo: "produto", valor, foto, modelo: { presente: true, glb, arHabilitado: true } });
    const produto = salvo.dados?.produtos.find(({ slug }) => slug === "produto-integrado");
    expect(produto?.modelo).toMatchObject({ validacaoEscala: "validada-arquivo", arHabilitado: true });
    expect(produto?.foto.url).toMatch(/^\/arquivos\/.+\.webp$/);
    const id = produto!.id;
    const invalido = await editarPainel("casa-a", {
      tipo: "produto", id, valor: { ...valor, nome: "Falha de upload" },
      modelo: { presente: true, glb: new File(["inválido"], "quebrado.glb") },
    });
    expect(invalido.erro).toMatch(/GLB inválido/);
    await expect(obterProduto("casa-a", "produto-integrado")).resolves.toMatchObject({ nome: "Produto integrado" });
    const removido = await editarPainel("casa-a", { tipo: "produto", id, valor, modelo: { presente: false } });
    expect(removido.dados?.produtos.find((item) => item.id === id)?.modelo).toBeUndefined();
    await editarPainel("casa-a", { tipo: "excluir-produto", id });
    await expect(obterProduto("casa-a", "produto-integrado")).resolves.toBeNull();
  });

  it("conta os arquivos da ficha no limite de envios do admin e recusa com a mensagem do limite", async () => {
    await criarSessao(adminA);
    const banco = await obterBanco();
    // Os testes anteriores também enviaram arquivos: começa do zero.
    await banco.delete(tentativasLogin).where(like(tentativasLogin.chave, "envio:%"));
    const foto = new File([Uint8Array.from(await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#446644" },
    }).png().toBuffer())], "capa.png", { type: "image/png" });
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "prato-limite", nome: "Prato do limite",
      descricao: "Cadastro de teste", precoCentavos: 100, foto: { url: "", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    };
    const salvo = await editarPainel("casa-a", { tipo: "produto", valor, foto });
    expect(salvo.erro).toBeUndefined();
    const [arquivos] = await banco.select().from(tentativasLogin).where(eq(tentativasLogin.chave, `envio:arquivos:${adminA}`));
    const [bytes] = await banco.select().from(tentativasLogin).where(eq(tentativasLogin.chave, `envio:bytes:${adminA}`));
    expect([arquivos?.total, bytes?.total]).toEqual([1, foto.size]);

    await banco.update(tentativasLogin).set({ total: LIMITE_ENVIOS_HORA }).where(eq(tentativasLogin.chave, `envio:arquivos:${adminA}`));
    const id = salvo.dados!.produtos.find(({ slug }) => slug === "prato-do-limite")!.id;
    try {
    const recusado = await editarPainel("casa-a", { tipo: "produto", id, valor: { ...valor, nome: "Outro nome" }, foto });
    expect(recusado.erro).toMatch(/^Limite de envios: 120 arquivos por hora\. Tente de novo em \d+ minutos?\.$/);
    await expect(obterProduto("casa-a", "prato-do-limite")).resolves.toMatchObject({ nome: "Prato do limite" });
    // Sem arquivo novo, a edição não passa pelo limite.
    expect((await editarPainel("casa-a", { tipo: "produto", id, valor: { ...valor, nome: "Sem arquivo" } })).erro).toBeUndefined();
    } finally {
      await banco.delete(tentativasLogin).where(like(tentativasLogin.chave, "envio:%"));
      await editarPainel("casa-a", { tipo: "excluir-produto", id });
    }
  });

  it("GLB comprimido na ficha devolve a mensagem do que fazer, não a genérica", async () => {
    await criarSessao(adminA);
    const json = new TextEncoder().encode(JSON.stringify({
      asset: { version: "2.0" }, extensionsUsed: ["KHR_draco_mesh_compression"],
    }).padEnd(80, " "));
    const bytes = new Uint8Array(20 + json.length);
    const dv = new DataView(bytes.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, bytes.length, true);
    dv.setUint32(12, json.length, true); dv.setUint32(16, 0x4e4f534a, true);
    bytes.set(json, 20);
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "prato-draco", nome: "Prato Draco",
      descricao: "Cadastro de teste", precoCentavos: 100, foto: { url: "", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    };
    const foto = new File([Uint8Array.from(await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#446644" },
    }).png().toBuffer())], "capa.png", { type: "image/png" });
    const resultado = await editarPainel("casa-a", {
      tipo: "produto", valor, foto, modelo: { presente: true, glb: new File([bytes], "scan.glb") },
    });
    expect(resultado.erro).toMatch(/^Este GLB veio comprimido \(Draco, meshopt ou KTX2\)/);
    await (await obterBanco()).delete(tentativasLogin).where(like(tentativasLogin.chave, "envio:%"));
  });

  it("marca no painel o 3D criado a partir de uma foto, sem levar a marca ao cardápio público", async () => {
    await criarSessao(adminA);
    const foto = new File([Uint8Array.from(await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#446644" },
    }).png().toBuffer())], "capa.png");
    const io = new NodeIO();
    const doc = await io.readBinary(Uint8Array.from(await readFile("public/modelos/demo/prato-teste-28cm.glb")));
    doc.getRoot().listScenes()[0].setExtras({ [MARCA_PRATO_DA_FOTO]: true });
    const glb = new File([Uint8Array.from(await io.writeBinary(doc))], "prato-da-foto.glb");
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "prato-da-foto", nome: "Prato da foto",
      descricao: "Cadastro de teste", precoCentavos: 100, foto: { url: "", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
    };
    const salvo = await editarPainel("casa-a", { tipo: "produto", valor, foto, modelo: { presente: true, glb } });
    const produto = salvo.dados?.produtos.find(({ slug }) => slug === "prato-da-foto");
    expect(produto?.modelo).toMatchObject({ pratoDaFoto: true, medidasArquivo: { pratoDaFoto: true } });
    // Editar só o texto mantém a marca (o servidor reaproveita a leitura do arquivo salvo).
    const editado = await editarPainel("casa-a", {
      tipo: "produto", id: produto!.id, valor: { ...valor, nome: "Prato da foto 2" }, modelo: { presente: true },
    });
    expect(editado.dados?.produtos.find(({ id }) => id === produto!.id)?.modelo?.pratoDaFoto).toBe(true);
    const publico = await obterProduto("casa-a", "prato-da-foto");
    expect(publico?.modelo).toBeDefined();
    expect(publico?.modelo).not.toHaveProperty("pratoDaFoto");
    expect(publico?.modelo).not.toHaveProperty("medidasArquivo");
    await editarPainel("casa-a", { tipo: "excluir-produto", id: produto!.id });
  });
});

describe("cardápio público", () => {
  it("expõe apenas os dados publicados de cada restaurante", async () => {
    expect((await listarRestaurantes()).map((r) => r.slug)).toEqual(["casa-a"]);
    await expect(obterRestaurante("casa-b")).resolves.toBeNull();
    expect((await listarCategorias("casa-a")).map((c) => c.id)).toEqual([categoriaA]);
    await expect(listarCategorias("casa-b")).resolves.toEqual([]);
    expect((await listarProdutos("casa-a")).map((p) => p.slug)).toEqual(["prato"]);
    await expect(obterProduto("casa-a", "rascunho")).resolves.toBeNull();
    await expect(obterProduto("casa-a", "categoria-oculta")).resolves.toBeNull();
    await expect(obterProduto("casa-b", "prato")).resolves.toBeNull();
  });
});

const idAusente = "00000000-0000-4000-8000-000000000000";
const medidasPrato = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };

/** Cria uma entrada de produto independente dos casos de leitura existentes. */
function produtoEditavel(slug: string) {
  return { categoriaId: categoriaA, slug, nome: slug, descricao: "Descrição de teste", precoCentavos: 150, fotoUrl: "/foto.png" };
}

/** Lê o GLB já calibrado usado na demonstração. */
async function arquivoPrato() {
  return new File([Uint8Array.from(await readFile("public/modelos/demo/prato-teste-28cm.glb"))], "prato.glb");
}

describe("operações do cadastro", () => {
  it("valida o nome da categoria no repositório e persiste o nome aparado no limite", async () => {
    await criarSessao(adminA);
    const entrada = { slug: "valida-nome", nome: "Nome inicial" };
    const categoria = await salvarCategoria("casa-a", entrada);
    for (const nome of [" \t ", "a".repeat(81)]) {
      await expect(salvarCategoria("casa-a", { ...entrada, nome }, categoria.id))
        .rejects.toThrow("Informe um nome válido para a categoria.");
    }
    expect((await lerPainel("casa-a")).categorias.find(({ id }) => id === categoria.id)?.nome).toBe(entrada.nome);
    const nome = "a".repeat(80);
    await expect(salvarCategoria("casa-a", { ...entrada, nome: `  ${nome}  ` }, categoria.id))
      .resolves.toMatchObject({ nome, slug: entrada.slug });
    await excluirCategoria("casa-a", categoria.id);
  });

  it("valida e apara nome e descrição nas duas entradas do repositório de produtos", async () => {
    await criarSessao(adminA);
    const entrada = { ...produtoEditavel("valida-texto"), nome: "  Prato novo  ", descricao: "  Feito na casa  " };
    const produto = await salvarProduto("casa-a", entrada);
    expect(produto).toMatchObject({ nome: "Prato novo", descricao: "Feito na casa" });
    for (const alteracao of [{ nome: "  " }, { descricao: "  " }, { nome: "a".repeat(101) }, { descricao: "a".repeat(1001) }]) {
      const invalido = { ...entrada, ...alteracao };
      await expect(salvarProduto("casa-a", invalido, produto.id)).rejects.toThrow("Informe nome e descrição válidos.");
      await expect(salvarProdutoComArquivos("casa-a", invalido, {}, produto.id)).rejects.toThrow("Informe nome e descrição válidos.");
    }
    const persistido = (await lerPainel("casa-a")).produtos.find((item) => item.produtos.id === produto.id)?.produtos;
    expect(persistido).toMatchObject({ nome: "Prato novo", descricao: "Feito na casa" });
    await excluirProduto("casa-a", produto.id);
  });

  it("recusa nome de restaurante inválido no repositório e persiste o nome aparado", async () => {
    await criarSessao(adminA);
    const atual = (await lerPainel("casa-a")).identidade;
    for (const nome of ["  ", "a".repeat(101)]) {
      await expect(salvarIdentidade("casa-a", { ...atual, nome }))
        .rejects.toThrow("Informe um nome de até 100 caracteres.");
    }
    expect((await lerPainel("casa-a")).identidade.nome).toBe(atual.nome);
    await salvarIdentidade("casa-a", { ...atual, nome: `  ${atual.nome}  ` });
    expect((await lerPainel("casa-a")).identidade.nome).toBe(atual.nome);
  });

  it("cria, edita e exclui categoria e produto, tornando o produto invisível após a exclusão", async () => {
    await criarSessao(adminA);
    await expect(salvarCategoria("casa-a", { nome: "Falha", slug: "SLUG ILEGAL" })).rejects.toThrow("Slug");
    const categoria = await salvarCategoria("casa-a", { nome: "Nova", slug: "nova", publicado: true });
    await expect(salvarCategoria("casa-a", { nome: "Editada", slug: "nova" }, categoria.id))
      .resolves.toMatchObject({ nome: "Editada" });
    await expect(excluirCategoria("casa-a", idAusente)).rejects.toThrow("Categoria");
    const entrada = { ...produtoEditavel("prato-novo"), categoriaId: categoria.id, publicado: true, fotoUrl: "https://fotos.example/prato.png" };
    await expect(salvarProduto("casa-a", { ...entrada, precoCentavos: -1 })).rejects.toThrow("Preço");
    await expect(salvarProduto("casa-a", { ...entrada, precoCentavos: 1.5 })).rejects.toThrow("Preço");
    await expect(salvarProduto("casa-a", { ...entrada, dimensoes: { ...medidasPrato, alturaCm: 0 } })).rejects.toThrow("medidas");
    for (const fotoUrl of ["/foto com espaço.png", "http://fotos.example/prato.png", "https://u@fotos.example/prato.png", "https://:s@fotos.example/prato.png"]) {
      await expect(salvarProduto("casa-a", { ...entrada, fotoUrl })).rejects.toThrow("imagem");
    }
    await expect(salvarProduto("casa-a", entrada, idAusente)).rejects.toThrow("Produto");
    const produto = await salvarProduto("casa-a", entrada);
    await salvarProduto("casa-a", { ...entrada, dimensoes: medidasPrato }, produto.id);
    await expect(obterProduto("casa-a", entrada.slug)).resolves.toMatchObject({ id: produto.id, foto: { url: entrada.fotoUrl } });
    await expect(excluirProduto("casa-a", idAusente)).rejects.toThrow("Produto");
    await excluirProduto("casa-a", produto.id);
    await excluirCategoria("casa-a", categoria.id);
    await expect(obterProduto("casa-a", entrada.slug)).resolves.toBeNull();
    expect(updateTag).toHaveBeenCalledWith("restaurante:casa-a");
  });

  it("substitui a sessão usando cookie Secure em produção e encaminha a ação de logout", async () => {
    await expect(entrar("a".repeat(255), senha)).rejects.toThrow(/credenciais/i);
    await expect(entrar("teste@casa-a.test", "s".repeat(1025))).rejects.toThrow(/credenciais/i);
    await criarSessao(adminA);
    const anterior = cookie.valor;
    vi.stubEnv("NODE_ENV", "production");
    try {
      await criarSessao(adminA);
      const novo = cookie.valor;
      expect(novo).not.toBe(anterior);
      expect(cookie.set).toHaveBeenLastCalledWith("cardapio_sessao", novo, expect.objectContaining({ secure: true }));
      cookie.valor = anterior;
      await expect(lerSessao()).resolves.toBeNull();
      cookie.valor = novo;
      await sair();
      expect(cookie.valor).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("valida o upload e só habilita AR com USDZ após confirmação explícita", async () => {
    await criarSessao(adminA);
    const produto = await salvarProduto("casa-a", { ...produtoEditavel("com-usdz"), publicado: true });
    const entrada = { glb: await arquivoPrato(), origem: "modelagem" as const, arHabilitado: true, posterUrl: "/foto.png" };
    await expect(salvarModelo("casa-a", idAusente, entrada)).rejects.toThrow("Produto");
    await expect(salvarModelo("casa-a", produto.id, entrada)).rejects.toThrow("medidas");
    await expect(confirmarEscalaNoAparelho("casa-a", produto.id)).rejects.toThrow("sem modelo");
    await salvarProduto("casa-a", { ...produtoEditavel("com-usdz"), dimensoes: medidasPrato }, produto.id);
    const grande = new File([new Uint8Array(15_000_001)], "grande.usdz");
    await expect(salvarModelo("casa-a", produto.id, { ...entrada, usdz: grande })).rejects.toThrow("15 MB");
    const usdz = new File([zipArmazenado("prato.usda").bytes], "prato.usdz");
    await expect(salvarModelo("casa-a", produto.id, { ...entrada, usdz })).rejects.toThrow("escala conferida");
    await salvarModelo("casa-a", produto.id, { ...entrada, usdz, arHabilitado: false, credito: "Equipe" });
    await expect(definirAr("casa-a", produto.id, true)).rejects.toThrow("utilizável");
    const salvo = await obterProduto("casa-a", produto.slug);
    expect(salvo?.modelo).toMatchObject({ validacaoEscala: "pendente", arHabilitado: false, credito: "Equipe" });
    const chave = salvo!.modelo!.usdzUrl!.slice("/arquivos/".length);
    await expect(arquivoPublicado(chave)).resolves.toMatchObject({ extensao: "usdz" });
    await confirmarEscalaNoAparelho("casa-a", produto.id);
    await definirAr("casa-a", produto.id, true);
    await definirAr("casa-a", produto.id, false);
    await salvarProduto("casa-a", { ...produtoEditavel("com-usdz"), dimensoes: { ...medidasPrato, alturaCm: 2.52 } }, produto.id);
    await expect(obterProduto("casa-a", produto.slug)).resolves.toMatchObject({ modelo: { validacaoEscala: "pendente" } });
    await salvarProduto("casa-a", { ...produtoEditavel("com-usdz"), dimensoes: { ...medidasPrato, alturaCm: 4 } }, produto.id);
    await expect(confirmarEscalaNoAparelho("casa-a", produto.id)).rejects.toThrow("compatível");
    await salvarProduto("casa-a", { ...produtoEditavel("com-usdz"), dimensoes: null }, produto.id);
    await expect(confirmarEscalaNoAparelho("casa-a", produto.id)).rejects.toThrow("sem modelo");
    await excluirProduto("casa-a", produto.id);
    await expect(arquivoPublicado(chave)).resolves.toBeNull();
  });

  it("publica apenas a imagem referenciada e recusa chaves fora do armazenamento", async () => {
    await criarSessao(adminA);
    const produto = await salvarProduto("casa-a", { ...produtoEditavel("com-foto"), publicado: true });
    const chave = await armazenamento.salvar(restauranteA, produto.id, "png", Uint8Array.of(1, 2, 3));
    await expect(arquivoPublicado(chave)).resolves.toBeNull();
    await salvarProduto("casa-a", { ...produtoEditavel("com-foto"), fotoUrl: armazenamento.url(chave) }, produto.id);
    await expect(arquivoPublicado(chave)).resolves.toMatchObject({ extensao: "png" });
    await expect(arquivoPublicado("arquivo-fora-do-catalogo")).resolves.toBeNull();
    expect(() => armazenamento.url("fora")).toThrow("Chave");
    expect(() => armazenamento.ler("fora")).toThrow("Chave");
    await excluirProduto("casa-a", produto.id);
  });

  it("reserva o logo privado ao administrador vinculado até publicar o restaurante", async () => {
    const banco = await obterBanco();
    const [restaurante] = await banco.insert(restaurantes).values({
      ...identidade, slug: "casa-logo-privado", publicado: false,
    }).returning();
    const chave = await armazenamento.salvar(restaurante.id, restaurante.id, "png", Uint8Array.of(1, 2, 3));
    const modelo = await armazenamento.salvar(restaurante.id, restaurante.id, "glb", Uint8Array.of(4));
    await banco.update(restaurantes).set({ logoUrl: armazenamento.url(chave) }).where(eq(restaurantes.id, restaurante.id));
    await expect(arquivoPublicado(chave)).resolves.toBeNull();
    await expect(arquivoAdministrado(chave)).resolves.toBeNull();

    await criarSessao(adminA);
    await expect(arquivoAdministrado(chave)).resolves.toBeNull();
    await banco.insert(membros).values({ usuarioId: adminA, restauranteId: restaurante.id });
    await expect(arquivoAdministrado(chave)).resolves.toMatchObject({ extensao: "png" });
    await expect(arquivoAdministrado(modelo)).resolves.toBeNull();
    await banco.update(restaurantes).set({ publicado: true }).where(eq(restaurantes.id, restaurante.id));
    await expect(arquivoPublicado(chave)).resolves.toMatchObject({ extensao: "png" });
  });

  it("responde 404 sem cache quando a referência existe mas o arquivo sumiu do disco", async () => {
    const chave = `${restauranteA}/${restauranteA}/${"0".repeat(64)}.png`;
    const banco = await obterBanco();
    const [anterior] = await banco.select({ logoUrl: restaurantes.logoUrl }).from(restaurantes).where(eq(restaurantes.id, restauranteA));
    await banco.update(restaurantes).set({ logoUrl: armazenamento.url(chave) }).where(eq(restaurantes.id, restauranteA));
    try {
      await expect(arquivoPublicado(chave)).resolves.toMatchObject({ extensao: "png" });
      const resposta = await GET(new Request(`https://cardapio.test/arquivos/${chave}`), {
        params: Promise.resolve({ chave: chave.split("/") }),
      });
      expect(resposta.status).toBe(404);
      expect(resposta.headers.get("Cache-Control")).toBe("no-store");
    } finally {
      await banco.update(restaurantes).set(anterior).where(eq(restaurantes.id, restauranteA));
    }
  });
});

describe("dietas e alergênicos", () => {
  const base = {
    categoriaId: "", slug: "salada-verde", nome: "Salada verde", descricao: "Folhas da estação", precoCentavos: 2500, fotoUrl: "/foto.png",
  };

  it("grava a seleção normalizada e devolve no cardápio público", async () => {
    await criarSessao(adminA);
    const criado = await salvarProduto("casa-a", {
      ...base, categoriaId: categoriaA, publicado: true, dietas: ["sem-gluten", "vegano"], alergenos: ["soja"],
    });
    expect(criado).toMatchObject({ dietas: ["vegano", "sem-gluten"], alergenos: ["soja"] });
    await expect(obterProduto("casa-a", "salada-verde")).resolves.toMatchObject({ dietas: ["vegano", "sem-gluten"], alergenos: ["soja"] });
    await expect(obterProduto("casa-a", "prato")).resolves.toMatchObject({ dietas: [], alergenos: [] });

    // Sem os campos, a edição mantém o que já estava declarado e ainda confere a combinação.
    await expect(salvarProduto("casa-a", { ...base, categoriaId: categoriaA, alergenos: ["ovo"] }, criado.id))
      .rejects.toThrow("Selecione dietas compatíveis com os alergênicos marcados em Contém.");
    await expect(salvarProduto("casa-a", { ...base, categoriaId: categoriaA, nome: "Salada da casa" }, criado.id))
      .resolves.toMatchObject({ nome: "Salada da casa", dietas: ["vegano", "sem-gluten"], alergenos: ["soja"] });
  });

  it("recusa opções desconhecidas e combinações incompatíveis sem gravar", async () => {
    await criarSessao(adminA);
    const novo = { ...base, categoriaId: categoriaA, slug: "peixe-grelhado", nome: "Peixe grelhado" };
    await expect(salvarProduto("casa-a", { ...novo, dietas: ["paleo"] as never }))
      .rejects.toThrow("Selecione apenas as opções disponíveis em Dietas e Contém.");
    await expect(salvarProduto("casa-a", { ...novo, dietas: ["vegetariano"], alergenos: ["peixe"] }))
      .rejects.toThrow("Selecione dietas compatíveis com os alergênicos marcados em Contém.");
    await expect(obterProduto("casa-a", "peixe-grelhado")).resolves.toBeNull();
  });

  it("a ação do painel devolve a mensagem para o formulário", async () => {
    await criarSessao(adminA);
    const valor = {
      restauranteSlug: "casa-a", categoriaSlug: "pratos", slug: "prato", nome: "Prato",
      descricao: "Prato da casa", precoCentavos: 100, foto: { url: "/foto.png", descricao: "", ilustrativa: false },
      dimensoes: { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 },
      dietas: ["sem-gluten" as const], alergenos: ["gluten" as const],
    };
    await expect(editarPainel("casa-a", { tipo: "produto", id: produtoA, valor })).resolves.toEqual({
      erro: "Selecione dietas compatíveis com os alergênicos marcados em Contém.",
    });
    await expect(editarPainel("casa-a", { tipo: "produto", id: produtoA, valor: { ...valor, alergenos: ["leite" as const] } }))
      .resolves.toMatchObject({ dados: expect.anything() });
    await expect(obterProduto("casa-a", "prato")).resolves.toMatchObject({ dietas: ["sem-gluten"], alergenos: ["leite"] });
  });
});
