// @vitest-environment node

import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { fecharBanco, obterBanco } from "../db/cliente";
import { restaurantes, tentativasLogin } from "../db/schema";
import { chaveDoIpEventos, JANELA_EVENTOS_MS, LIMITE_EVENTOS_RESTAURANTE, reservarEvento } from "./limite-eventos";

const inicio = new Date("2026-12-06T12:00:00Z");
let casa: string;

beforeAll(async () => {
  const identidade = { nome: "Casa", logoUrl: "/logo.svg", tema: TEMA_PADRAO, avaliacaoGoogleUrl: null };
  const [publicada] = await (await obterBanco()).insert(restaurantes).values([
    { ...identidade, slug: "casa-eventos", publicado: true },
    { ...identidade, slug: "casa-oculta-eventos", publicado: false },
  ]).returning();
  casa = publicada.id;
});
afterEach(async () => {
  await (await obterBanco()).delete(tentativasLogin);
  vi.unstubAllEnvs();
});
afterAll(fecharBanco);

describe("limite de eventos", () => {
  it("limita o restaurante na janela e reabre depois dela", async () => {
    expect(await reservarEvento("casa-eventos", new Headers(), inicio)).toBe(true);
    await (await obterBanco()).update(tentativasLogin).set({ total: LIMITE_EVENTOS_RESTAURANTE })
      .where(eq(tentativasLogin.chave, `evento:restaurante:${casa}`));
    expect(await reservarEvento("casa-eventos", new Headers(), new Date(inicio.getTime() + 30_000))).toBe(false);
    expect(await reservarEvento("casa-eventos", new Headers(), new Date(inicio.getTime() + JANELA_EVENTOS_MS))).toBe(true);
  });

  it("restaurante inexistente ou oculto não conta nem cria contador", async () => {
    expect(await reservarEvento("nao-existe", new Headers(), inicio)).toBe(false);
    expect(await reservarEvento("casa-oculta-eventos", new Headers(), inicio)).toBe(false);
    expect(await (await obterBanco()).select().from(tentativasLogin)).toEqual([]);
  });

  it("com IP confiável, guarda só o HMAC diário do IP", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    await reservarEvento("casa-eventos", new Headers({ "x-cliente-ip": "192.0.2.80" }), inicio);
    const chaves = (await (await obterBanco()).select().from(tentativasLogin)).map(({ chave }) => chave);
    expect(chaves).toContain(chaveDoIpEventos("192.0.2.80", inicio));
    expect(chaves.join()).not.toContain("192.0.2.80");
    expect(chaveDoIpEventos("192.0.2.80", inicio)).toMatch(/^evento:ip:[0-9a-f]{64}$/);
    expect(chaveDoIpEventos("192.0.2.80", new Date(inicio.getTime() + 86_400_000))).not.toBe(chaveDoIpEventos("192.0.2.80", inicio));
  });
});
