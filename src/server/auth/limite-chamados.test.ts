// @vitest-environment node

import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { fecharBanco, obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import {
  chaveDoIp, JANELA_CHAMADOS_MS, LIMITE_CHAMADOS_IP, LIMITE_CHAMADOS_RESTAURANTE, reservarChamado,
} from "./limite-chamados";

const inicio = new Date("2026-12-06T12:00:00Z");

/** Instante `ms` depois do início do teste. */
function depois(ms: number) {
  return new Date(inicio.getTime() + ms);
}

/** Cabeçalhos de um cliente atrás do proxy configurado. */
function cliente(ip: string) {
  return new Headers({ "x-cliente-ip": ip });
}

afterEach(async () => {
  await (await obterBanco()).delete(tentativasLogin);
  vi.unstubAllEnvs();
});
afterAll(fecharBanco);

describe("limite de chamados", () => {
  it("limita cada IP na janela de 1 minuto e reabre depois dela", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    const restaurante = randomUUID();
    for (let vez = 0; vez < LIMITE_CHAMADOS_IP; vez++) {
      expect(await reservarChamado(restaurante, cliente("192.0.2.1"), depois(vez * 1000))).toEqual({ liberado: true });
    }
    expect(await reservarChamado(restaurante, cliente("192.0.2.1"), depois(10_000)))
      .toEqual({ liberado: false, espera: JANELA_CHAMADOS_MS - 10_000 });
    // Outro IP do mesmo salão continua chamando.
    expect(await reservarChamado(restaurante, cliente("192.0.2.2"), depois(10_000))).toEqual({ liberado: true });
    expect(await reservarChamado(restaurante, cliente("192.0.2.1"), depois(JANELA_CHAMADOS_MS))).toEqual({ liberado: true });
  });

  it("limita o restaurante inteiro, sem afetar outro restaurante", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    const [casa, outra] = [randomUUID(), randomUUID()];
    for (let vez = 0; vez < LIMITE_CHAMADOS_RESTAURANTE; vez++) {
      expect(await reservarChamado(casa, cliente(`198.51.100.${vez + 1}`), depois(0))).toEqual({ liberado: true });
    }
    expect(await reservarChamado(casa, cliente("203.0.113.9"), depois(30_000)))
      .toEqual({ liberado: false, espera: 30_000 });
    expect(await reservarChamado(outra, cliente("203.0.113.9"), depois(30_000))).toEqual({ liberado: true });
  });

  it("sem IP confiável conta só o restaurante", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", undefined);
    const restaurante = randomUUID();
    for (let vez = 0; vez < LIMITE_CHAMADOS_IP + 2; vez++) {
      expect(await reservarChamado(restaurante, cliente("192.0.2.1"), depois(0))).toEqual({ liberado: true });
    }
    const chaves = (await (await obterBanco()).select().from(tentativasLogin)).map(({ chave }) => chave);
    expect(chaves).toEqual([`chamado:restaurante:${restaurante}`]);
  });

  it("não guarda o IP: a chave é um HMAC que muda a cada dia", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    await reservarChamado(randomUUID(), cliente("192.0.2.77"), depois(0));
    const chaves = (await (await obterBanco()).select().from(tentativasLogin)).map(({ chave }) => chave);
    expect(chaves.join()).not.toContain("192.0.2.77");
    expect(chaves).toContain(chaveDoIp("192.0.2.77", depois(0)));
    expect(chaveDoIp("192.0.2.77", depois(0))).toMatch(/^chamado:ip:[0-9a-f]{64}$/);
    expect(chaveDoIp("192.0.2.77", depois(24 * 60 * JANELA_CHAMADOS_MS))).not.toBe(chaveDoIp("192.0.2.77", depois(0)));
    expect(chaveDoIp("192.0.2.77", depois(0), "outro-segredo")).not.toBe(chaveDoIp("192.0.2.77", depois(0)));
  });

  it("apaga os contadores vencidos ao reservar", async () => {
    const banco = await obterBanco();
    await banco.insert(tentativasLogin).values({ chave: "chamado:restaurante:velho", total: 30, expiraEm: depois(-1) });
    await reservarChamado(randomUUID(), new Headers(), depois(0));
    const chaves = (await banco.select().from(tentativasLogin)).map(({ chave }) => chave);
    expect(chaves).not.toContain("chamado:restaurante:velho");
  });
});
