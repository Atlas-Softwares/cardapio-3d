// @vitest-environment node

import "server-only";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { editarPainel } from "../../features/admin/services/acoes-painel";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { criarSessao } from "../auth/sessao";
import { gerarHashSenha } from "../auth/senha";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, membros, produtos, restaurantes, usuarios } from "../db/schema";
import { listarProdutos, obterProduto } from "./cardapio";
import { marcarDestaque, marcarEsgotado } from "./painel";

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

const slug = "casa-do-dia";
const identidade = { nome: "Casa do Dia", logoUrl: "/logo.svg", tema: TEMA_PADRAO, publicado: true, avaliacaoGoogleUrl: null };
/** 23h30 de 05/12 em Brasília (02h30 de 06/12 em UTC): o jantar ainda é do dia 05. */
const noiteDoDia5 = new Date("2026-12-06T02:30:00Z");
/** 00h10 de 06/12 em Brasília. */
const madrugadaDoDia6 = new Date("2026-12-06T03:10:00Z");
let admin: string;
const pratos: string[] = [];
let pratoDeOutraCasa: string;

beforeAll(async () => {
  const banco = await obterBanco();
  const [casa, outra] = await banco.insert(restaurantes).values([
    { ...identidade, slug }, { ...identidade, slug: "outra-casa" },
  ]).returning();
  const [usuario] = await banco.insert(usuarios).values({
    nome: "Admin", email: "admin@dia.test", senhaHash: await gerarHashSenha("Senha de teste"),
  }).returning();
  admin = usuario.id;
  await banco.insert(membros).values({ usuarioId: admin, restauranteId: casa.id });
  const [categoria, categoriaOutra] = await banco.insert(categorias).values([
    { restauranteId: casa.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: outra.id, slug: "pratos", nome: "Pratos", publicado: true },
  ]).returning();
  const base = { descricao: "Descrição", precoCentavos: 1000, fotoUrl: "/foto.png", publicado: true };
  const criados = await banco.insert(produtos).values(["a", "b", "c", "d"].map((letra) => ({
    ...base, restauranteId: casa.id, categoriaId: categoria.id, slug: `prato-${letra}`, nome: `Prato ${letra.toUpperCase()}`,
  }))).returning();
  pratos.push(...criados.map(({ id }) => id));
  const [daOutra] = await banco.insert(produtos).values({
    ...base, restauranteId: outra.id, categoriaId: categoriaOutra.id, slug: "prato-a", nome: "Prato A",
  }).returning();
  pratoDeOutraCasa = daOutra.id;
});
beforeEach(async () => {
  await criarSessao(admin);
});
afterEach(() => {
  vi.useRealTimers();
});
afterAll(fecharBanco);

/** Fixa só o relógio (Date), sem mexer nos timers que o PGlite usa. */
function relogio(agora: Date) {
  vi.useFakeTimers({ toFake: ["Date"], now: agora });
}

/** Lê do banco a marcação gravada de um prato. */
async function gravado(id: string) {
  const [linha] = await (await obterBanco()).select({ esgotadoEm: produtos.esgotadoEm, destaque: produtos.destaque })
    .from(produtos).where(eq(produtos.id, id));
  return linha;
}

describe("esgotado hoje", () => {
  it("grava o dia de Brasília, aparece no cardápio só nesse dia e volta sozinho no seguinte", async () => {
    relogio(noiteDoDia5);
    await marcarEsgotado(slug, pratos[0], true);
    expect(await gravado(pratos[0])).toMatchObject({ esgotadoEm: "2026-12-05" });
    expect(updateTag).toHaveBeenCalledWith(`restaurante:${slug}`);
    expect((await obterProduto(slug, "prato-a"))?.esgotadoEm).toBe("2026-12-05");
    expect((await listarProdutos(slug)).filter(({ esgotadoEm }) => esgotadoEm).map(({ slug: s }) => s)).toEqual(["prato-a"]);

    relogio(madrugadaDoDia6);
    // A data continua no banco, mas não vale mais: ninguém precisou desmarcar.
    expect(await gravado(pratos[0])).toMatchObject({ esgotadoEm: "2026-12-05" });
    expect((await obterProduto(slug, "prato-a"))?.esgotadoEm).toBeUndefined();
  });

  it("devolve o prato ao cardápio quando desmarcado e isola os restaurantes", async () => {
    await marcarEsgotado(slug, pratos[1], true);
    await marcarEsgotado(slug, pratos[1], false);
    expect(await gravado(pratos[1])).toMatchObject({ esgotadoEm: null });
    await expect(marcarEsgotado(slug, pratoDeOutraCasa, true)).rejects.toThrow("Produto não encontrado.");
    await expect(marcarEsgotado("outra-casa", pratoDeOutraCasa, true)).rejects.toThrow();
    expect(await gravado(pratoDeOutraCasa)).toMatchObject({ esgotadoEm: null });
  });

  it("a ação do painel marca e devolve o estado do dia para a lista", async () => {
    const resposta = await editarPainel(slug, { tipo: "esgotado", id: pratos[2], esgotado: true });
    expect(resposta.erro).toBeUndefined();
    const linha = resposta.dados?.produtos.find(({ id }) => id === pratos[2]);
    expect(linha).toMatchObject({ esgotadoHoje: true });
    const desfeita = await editarPainel(slug, { tipo: "esgotado", id: pratos[2], esgotado: false });
    expect(desfeita.dados?.produtos.find(({ id }) => id === pratos[2])).toMatchObject({ esgotadoHoje: false });
    expect(await editarPainel(slug, { tipo: "esgotado", id: pratoDeOutraCasa, esgotado: true }))
      .toEqual({ erro: "Produto não encontrado." });
  });
});

describe("destaques", () => {
  it("aceita até 3 por restaurante, recusa o quarto e libera a vaga ao tirar um", async () => {
    for (const id of pratos.slice(0, 3)) await marcarDestaque(slug, id, true);
    // Marcar de novo um que já está em destaque não conta vaga.
    await marcarDestaque(slug, pratos[0], true);
    await expect(marcarDestaque(slug, pratos[3], true))
      .rejects.toThrow("Limite de 3 destaques atingido. Tire o destaque de outro prato antes.");
    expect(await gravado(pratos[3])).toMatchObject({ destaque: false });
    expect((await listarProdutos(slug)).filter(({ destaque }) => destaque).map(({ slug: s }) => s))
      .toEqual(["prato-a", "prato-b", "prato-c"]);

    await marcarDestaque(slug, pratos[0], false);
    await marcarDestaque(slug, pratos[3], true);
    expect((await listarProdutos(slug)).filter(({ destaque }) => destaque).map(({ slug: s }) => s))
      .toEqual(["prato-b", "prato-c", "prato-d"]);
  });

  it("não deixa dois pedidos simultâneos passarem do limite", async () => {
    for (const id of pratos) await marcarDestaque(slug, id, false);
    const resultados = await Promise.allSettled(pratos.map((id) => marcarDestaque(slug, id, true)));
    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(3);
    expect((await listarProdutos(slug)).filter(({ destaque }) => destaque)).toHaveLength(3);
  });

  it("a ação do painel devolve a mensagem do limite e recusa prato de outro restaurante", async () => {
    const livre = (await listarProdutos(slug)).find(({ destaque }) => !destaque)!;
    expect(await editarPainel(slug, { tipo: "destaque", id: livre.id, destaque: true }))
      .toEqual({ erro: "Limite de 3 destaques atingido. Tire o destaque de outro prato antes." });
    expect(await editarPainel(slug, { tipo: "destaque", id: pratoDeOutraCasa, destaque: true }))
      .toEqual({ erro: "Produto não encontrado." });
    const tirado = (await listarProdutos(slug)).find(({ destaque }) => destaque)!;
    const resposta = await editarPainel(slug, { tipo: "destaque", id: tirado.id, destaque: false });
    expect(resposta.dados?.produtos.find(({ id }) => id === tirado.id)).toMatchObject({ destaque: false });
  });
});
