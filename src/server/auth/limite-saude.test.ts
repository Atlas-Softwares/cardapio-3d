// @vitest-environment node
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cliente = vi.hoisted(() => ({ travar: false }));
vi.mock("../db/cliente", async (original) => {
  const real = await original<typeof import("../db/cliente")>();
  // Com travar ligado, o banco nunca responde (como um Postgres fora do ar sem recusar a conexão).
  return { ...real, obterBanco: () => cliente.travar ? new Promise(() => {}) : real.obterBanco() };
});

import { fecharBanco, obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import { JANELA_SAUDE_MS, LIMITE_SAUDE_IP, reiniciarContadorSaudeEmMemoria, reservarSaude } from "./limite-saude";

const inicio = new Date("2026-12-06T12:00:00Z");
const comIp = new Headers({ "x-cliente-ip": "192.0.2.30" });

beforeEach(async () => {
  cliente.travar = false;
  reiniciarContadorSaudeEmMemoria();
  vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
  await (await obterBanco()).delete(tentativasLogin);
});
afterEach(() => vi.unstubAllEnvs());
afterAll(fecharBanco);

describe("reservarSaude", () => {
  it("no banco: limita o IP na janela, informa a espera e reabre depois", async () => {
    for (let vez = 0; vez < LIMITE_SAUDE_IP; vez++) expect(await reservarSaude(comIp, inicio)).toEqual({ liberado: true });
    expect(await reservarSaude(comIp, new Date(inicio.getTime() + 15_000))).toEqual({ liberado: false, espera: 45_000 });
    expect(await reservarSaude(comIp, new Date(inicio.getTime() + JANELA_SAUDE_MS))).toEqual({ liberado: true });
  });

  it("banco que não responde no prazo: usa a memória com os mesmos limites", async () => {
    cliente.travar = true;
    for (let vez = 0; vez < LIMITE_SAUDE_IP; vez++) expect(await reservarSaude(comIp, inicio, 5)).toEqual({ liberado: true });
    expect(await reservarSaude(comIp, new Date(inicio.getTime() + 30_000), 5)).toEqual({ liberado: false, espera: 30_000 });
    expect(await reservarSaude(new Headers({ "x-cliente-ip": "192.0.2.31" }), inicio, 5)).toEqual({ liberado: true });
    // Na janela seguinte as chaves vencidas saem da memória e tudo reabre.
    expect(await reservarSaude(comIp, new Date(inicio.getTime() + JANELA_SAUDE_MS), 5)).toEqual({ liberado: true });
  });
});
