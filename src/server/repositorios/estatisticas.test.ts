// @vitest-environment node

import "server-only";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../app/api/eventos/route";
import { consultarEstatisticas } from "../../features/estatisticas/services/acoes-estatisticas";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { fecharBanco, obterBanco } from "../db/cliente";
import { categorias, estatisticasDiarias, produtos, restaurantes, tentativasLogin } from "../db/schema";
import { LIMITE_EVENTOS_IP } from "../auth/limite-eventos";
import { diaNoBrasil } from "../../features/estatisticas/models/evento";
import { listarEstatisticas, registrarEvento } from "./estatisticas";

const sessao = vi.hoisted(() => ({ restauranteId: "", negar: false }));
vi.mock("../auth/sessao", () => ({
  exigirAdminDe: vi.fn(async () => {
    if (sessao.negar) throw new Error("Acesso administrativo negado.");
    return { restauranteId: sessao.restauranteId };
  }),
}));

const agora = new Date("2026-12-05T15:00:00Z");
let casaA: string;
let casaB: string;
let prato: string;
let suco: string;

/** Lê o total gravado para um prato, tipo e dia. */
async function total(produtoId: string, tipo: "ver-produto" | "abrir-3d", dia = "2026-12-05") {
  const [linha] = await (await obterBanco()).select({ total: estatisticasDiarias.total }).from(estatisticasDiarias)
    .where(and(eq(estatisticasDiarias.produtoId, produtoId), eq(estatisticasDiarias.tipo, tipo), eq(estatisticasDiarias.dia, dia)));
  return linha?.total ?? 0;
}

/** Monta o beacon como o navegador envia. */
function beacon(corpo: string, cabecalhos: Record<string, string> = {}) {
  return new Request("http://localhost/api/eventos", {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", "sec-fetch-site": "same-origin", ...cabecalhos },
    body: corpo,
  });
}

beforeAll(async () => {
  const banco = await obterBanco();
  const identidade = { nome: "Casa", logoUrl: "/logo.svg", tema: TEMA_PADRAO, avaliacaoGoogleUrl: null };
  const [a, b, oculta] = await banco.insert(restaurantes).values([
    { ...identidade, slug: "casa-a", publicado: true },
    { ...identidade, slug: "casa-b", publicado: true },
    { ...identidade, slug: "casa-oculta", publicado: false },
  ]).returning();
  casaA = a.id;
  casaB = b.id;
  const [catA, catOculta, catB, catDoOculto] = await banco.insert(categorias).values([
    { restauranteId: a.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: a.id, slug: "oculta", nome: "Oculta" },
    { restauranteId: b.id, slug: "pratos", nome: "Pratos", publicado: true },
    { restauranteId: oculta.id, slug: "pratos", nome: "Pratos", publicado: true },
  ]).returning();
  const base = { descricao: "", precoCentavos: 100, fotoUrl: "/foto.png" };
  const linhas = await banco.insert(produtos).values([
    { ...base, nome: "Prato", restauranteId: a.id, categoriaId: catA.id, slug: "prato", publicado: true },
    { ...base, nome: "Abacate", restauranteId: a.id, categoriaId: catA.id, slug: "suco", publicado: true },
    { ...base, nome: "Rascunho", restauranteId: a.id, categoriaId: catA.id, slug: "rascunho" },
    { ...base, nome: "Escondido", restauranteId: a.id, categoriaId: catOculta.id, slug: "escondido", publicado: true },
    { ...base, nome: "Prato B", restauranteId: b.id, categoriaId: catB.id, slug: "prato", publicado: true },
    { ...base, nome: "Do oculto", restauranteId: oculta.id, categoriaId: catDoOculto.id, slug: "do-oculto", publicado: true },
  ]).returning();
  prato = linhas[0].id;
  suco = linhas[1].id;
});

beforeEach(async () => {
  await (await obterBanco()).delete(estatisticasDiarias);
  sessao.restauranteId = casaA;
  sessao.negar = false;
});

afterAll(fecharBanco);

describe("registrarEvento", () => {
  it("cria o contador do dia e incrementa sem criar linhas por evento", async () => {
    for (let i = 0; i < 3; i++) await registrarEvento({ restaurante: "casa-a", produto: "prato", tipo: "ver-produto" }, agora);
    await registrarEvento({ restaurante: "casa-a", produto: "prato", tipo: "abrir-3d" }, agora);
    expect(await total(prato, "ver-produto")).toBe(3);
    expect(await total(prato, "abrir-3d")).toBe(1);
    expect(await (await obterBanco()).select().from(estatisticasDiarias)).toHaveLength(2);
  });

  it("separa o prato pelo restaurante, mesmo com o mesmo slug", async () => {
    await registrarEvento({ restaurante: "casa-b", produto: "prato", tipo: "ver-produto" }, agora);
    expect(await total(prato, "ver-produto")).toBe(0);
    const linhas = await (await obterBanco()).select().from(estatisticasDiarias);
    expect(linhas).toEqual([expect.objectContaining({ restauranteId: casaB, total: 1 })]);
  });

  it("ignora o que o cardápio público não mostra", async () => {
    for (const [restaurante, produto] of [
      ["casa-a", "rascunho"], ["casa-a", "escondido"], ["casa-oculta", "do-oculto"], ["casa-a", "nao-existe"], ["nao-existe", "prato"],
    ]) await registrarEvento({ restaurante, produto, tipo: "ver-produto" }, agora);
    expect(await (await obterBanco()).select().from(estatisticasDiarias)).toHaveLength(0);
  });

  it("conta no dia de Brasília: 23h de 05/12 ainda é 05/12", async () => {
    await registrarEvento({ restaurante: "casa-a", produto: "prato", tipo: "ver-produto" }, new Date("2026-12-06T02:00:00Z"));
    expect(await total(prato, "ver-produto", "2026-12-05")).toBe(1);
  });

  it("para no teto diário por prato e tipo e recomeça no dia seguinte", async () => {
    await (await obterBanco()).insert(estatisticasDiarias).values({
      restauranteId: casaA, produtoId: prato, dia: "2026-12-05", tipo: "ver-produto", total: 2_000,
    });
    await registrarEvento({ restaurante: "casa-a", produto: "prato", tipo: "ver-produto" }, agora);
    expect(await total(prato, "ver-produto")).toBe(2_000);
    await registrarEvento({ restaurante: "casa-a", produto: "prato", tipo: "ver-produto" }, new Date("2026-12-06T03:00:01Z"));
    expect(await total(prato, "ver-produto", "2026-12-06")).toBe(1);
  });
});

describe("listarEstatisticas", () => {
  /** Grava um total direto em um dia relativo a agora. */
  async function gravar(produtoId: string, dia: string, tipo: "ver-produto" | "abrir-3d" | "abrir-ar" | "ar-falhou", valor: number) {
    await (await obterBanco()).insert(estatisticasDiarias).values({ restauranteId: casaA, produtoId, dia, tipo, total: valor });
  }

  it("soma a janela pedida, incluindo hoje, e lista todos os pratos com zero quando ninguém os viu", async () => {
    await gravar(prato, "2026-12-05", "ver-produto", 10);
    await gravar(prato, "2026-11-29", "ver-produto", 5);
    await gravar(prato, "2026-11-28", "ver-produto", 100);
    await gravar(prato, "2026-12-01", "abrir-3d", 4);
    await gravar(prato, "2026-12-01", "abrir-ar", 2);
    await gravar(suco, "2026-11-10", "ar-falhou", 1);

    const sete = await listarEstatisticas("casa-a", 7, agora);
    expect(sete).toHaveLength(4);
    expect(sete.find((linha) => linha.produtoId === prato)).toEqual({
      produtoId: prato, nome: "Prato", visualizacoes: 15, aberturas3d: 4, toquesAr: 2, arIndisponivel: 0, arFalhou: 0,
    });
    expect(sete.find((linha) => linha.produtoId === suco)).toMatchObject({ visualizacoes: 0, aberturas3d: 0, arFalhou: 0 });
    const trinta = await listarEstatisticas("casa-a", 30, agora);
    expect(trinta.find((linha) => linha.produtoId === prato)?.visualizacoes).toBe(115);
    expect(trinta.find((linha) => linha.produtoId === suco)).toMatchObject({ visualizacoes: 0, arFalhou: 1 });
  });

  it("mostra só o restaurante administrado pela sessão", async () => {
    await registrarEvento({ restaurante: "casa-b", produto: "prato", tipo: "ver-produto" }, agora);
    const linhas = await listarEstatisticas("casa-a", 7, agora);
    expect(linhas.map(({ nome }) => nome).sort()).toEqual(["Abacate", "Escondido", "Prato", "Rascunho"]);
    expect(linhas.every(({ visualizacoes }) => visualizacoes === 0)).toBe(true);
    sessao.negar = true;
    await expect(listarEstatisticas("casa-b", 7, agora)).rejects.toThrow("Acesso administrativo negado.");
  });
});

describe("consultarEstatisticas", () => {
  it("recusa restaurante e período fora do formato antes de ler", async () => {
    for (const [restaurante, periodo] of [["Casa", 7], ["casa-a", 14], ["a".repeat(81), 7], [1, 7]] as const) {
      await expect(consultarEstatisticas(restaurante as string, periodo as 7)).rejects.toThrow("Consulta de estatísticas inválida.");
    }
    await expect(consultarEstatisticas("casa-a", 30)).resolves.toHaveLength(4);
  });
});

describe("POST /api/eventos", () => {
  const evento = JSON.stringify({ restaurante: "casa-a", produto: "prato", tipo: "ver-produto" });

  it("registra o beacon da mesma origem e responde vazio", async () => {
    const resposta = await POST(beacon(evento));
    expect(resposta.status).toBe(204);
    expect(await resposta.text()).toBe("");
    // A rota grava no dia de hoje (Brasília), não no "agora" fixo dos outros testes.
    expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBeGreaterThan(0);
  });

  it("responde igual para prato inexistente, sem revelar o cadastro", async () => {
    expect((await POST(beacon(JSON.stringify({ restaurante: "casa-a", produto: "rascunho", tipo: "ver-produto" })))).status).toBe(204);
    expect(await (await obterBanco()).select().from(estatisticasDiarias)).toHaveLength(0);
  });

  it("recusa outra origem, formato, corpo grande e JSON inválido", async () => {
    expect((await POST(beacon(evento, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect((await POST(beacon(evento, { "content-type": "application/x-www-form-urlencoded" }))).status).toBe(415);
    expect((await POST(beacon("x".repeat(300)))).status).toBe(413);
    expect((await POST(beacon(evento, { "content-length": "9999" }))).status).toBe(413);
    expect((await POST(beacon("{nao é json"))).status).toBe(400);
    expect((await POST(beacon(JSON.stringify({ restaurante: "casa-a", produto: "prato", tipo: "comprar" })))).status).toBe(400);
    expect((await POST(new Request("http://localhost/api/eventos", { method: "POST", headers: { "content-type": "text/plain" } }))).status).toBe(400);
    expect(await (await obterBanco()).select().from(estatisticasDiarias)).toHaveLength(0);
  });

  it("fora da produção aceita requisição sem Sec-Fetch-Site e application/json", async () => {
    const semCabecalho = new Request("http://localhost/api/eventos", {
      method: "POST", headers: { "content-type": "application/json" }, body: evento,
    });
    expect((await POST(semCabecalho)).status).toBe(204);
    expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBe(1);
  });

  describe("abuso", () => {
    beforeEach(async () => {
      await (await obterBanco()).delete(tentativasLogin);
    });

    it("em produção, sem Sec-Fetch-Site responde 204 e não conta; com ele, conta", async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("CARDAPIO_BANCO_LOCAL", "1");
      try {
        const resposta = await POST(beacon(evento, { "sec-fetch-site": "" }));
        expect(resposta.status).toBe(204);
        expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBe(0);
        expect((await POST(beacon(evento))).status).toBe(204);
        expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBe(1);
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("acima do limite por IP responde o mesmo 204 e para de contar, sem afetar outro IP", async () => {
      vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
      try {
        const mesmoIp = { "x-cliente-ip": "192.0.2.50" };
        for (let vez = 0; vez <= LIMITE_EVENTOS_IP; vez++) {
          expect((await POST(beacon(evento, mesmoIp))).status).toBe(204);
        }
        expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBe(LIMITE_EVENTOS_IP);
        expect((await POST(beacon(evento, { "x-cliente-ip": "192.0.2.51" }))).status).toBe(204);
        expect(await total(prato, "ver-produto", diaNoBrasil(new Date()))).toBe(LIMITE_EVENTOS_IP + 1);
        const chaves = (await (await obterBanco()).select().from(tentativasLogin)).map(({ chave }) => chave).join();
        expect(chaves).not.toContain("192.0.2.50");
      } finally {
        vi.unstubAllEnvs();
      }
    });
  });
});
