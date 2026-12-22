// @vitest-environment node

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { fecharBanco, obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import { identificarIp, limparTentativasEmail, reservarTentativaLogin } from "./limite-login";

const inicio = Date.UTC(2026, 0, 1);
const minuto = 60_000;

/** Usa um relógio controlado para testar os limites exatos da janela. */
function horario(minutos: number) {
  return new Date(inicio + minutos * minuto);
}

afterEach(async () => {
  await (await obterBanco()).delete(tentativasLogin);
  vi.unstubAllEnvs();
});
afterAll(fecharBanco);

describe("identificação do IP", () => {
  it("ignora cabeçalhos enviados diretamente sem configuração de confiança", () => {
    vi.stubEnv("LOGIN_IP_HEADER", undefined);
    expect(identificarIp(new Headers({ "x-forwarded-for": "192.0.2.1" }))).toBe("desconhecido");
  });

  it("aceita um IP único do proxy e normaliza IPv6", () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    expect(identificarIp(new Headers({ "x-cliente-ip": "192.0.2.1" }))).toBe("192.0.2.1");
    expect(identificarIp(new Headers({ "x-cliente-ip": "::ffff:c000:201" }))).toBe("192.0.2.1");
    expect(identificarIp(new Headers({ "x-cliente-ip": "2001:0db8:0:0:0:0:0:1" }))).toBe("2001:db8::1");
    expect(identificarIp(new Headers({ "x-cliente-ip": "192.0.2.1, 192.0.2.2" }))).toBe("desconhecido");
    expect(identificarIp(new Headers({ "x-cliente-ip": "texto" }))).toBe("desconhecido");
    expect(identificarIp(new Headers({ "x-cliente-ip": "fe80::1%eth0" }))).toBe("desconhecido");
  });
});

describe("limite persistido de login", () => {
  it("bloqueia um e-mail mesmo com IPs diferentes e libera 15 minutos após a quinta tentativa", async () => {
    const email = "conta@example.test";
    for (let i = 0; i < 5; i++) {
      await expect(reservarTentativaLogin(email, `192.0.2.${i + 1}`, horario(i * 3))).resolves.toMatchObject({ total: i + 1 });
    }
    await expect(reservarTentativaLogin(email, "192.0.2.8", horario(26))).rejects.toThrow(/limite/i);
    await expect(reservarTentativaLogin(email, "192.0.2.8", horario(27))).resolves.toMatchObject({ total: 1 });
  });

  it("bloqueia o IP ao trocar de conta e permite outro IP", async () => {
    const ip = "192.0.2.1";
    for (let i = 0; i < 30; i++) await reservarTentativaLogin(`conta${i}@example.test`, ip, horario(0));
    await expect(reservarTentativaLogin("outra@example.test", ip, horario(1))).rejects.toThrow(/limite/i);
    await expect(reservarTentativaLogin("outra@example.test", "192.0.2.9", horario(1))).resolves.toMatchObject({ total: 1 });
    await expect(reservarTentativaLogin("outra@example.test", ip, horario(15))).resolves.toMatchObject({ total: 2 });
  });

  it("reserva no máximo cinco tentativas concorrentes e mantém as chaves com hash no banco", async () => {
    const email = "conta@example.test";
    const ip = "192.0.2.1";
    const resultados = await Promise.allSettled(Array.from({ length: 8 }, () => reservarTentativaLogin(email, ip, horario(0))));
    expect(resultados.filter(({ status }) => status === "fulfilled")).toHaveLength(5);
    const registros = await (await obterBanco()).select().from(tentativasLogin);
    expect(registros).toHaveLength(2);
    expect(registros.every(({ chave, total }) => /^(email|ip):[a-f0-9]{64}$/.test(chave) && total === 5)).toBe(true);
  });

  it("limpa a janela do e-mail após sucesso sem apagar concorrentes ou tentativas do IP", async () => {
    const email = "conta@example.test";
    const ip = "192.0.2.1";
    const antiga = await reservarTentativaLogin(email, ip, horario(0));
    const atual = await reservarTentativaLogin(email, ip, horario(0));
    await limparTentativasEmail(antiga);
    expect(await (await obterBanco()).select().from(tentativasLogin)).toContainEqual(atual);
    await limparTentativasEmail(atual);
    const [registro] = await (await obterBanco()).select().from(tentativasLogin);
    expect(registro).toMatchObject({ chave: expect.stringMatching(/^ip:/), total: 2 });
    await expect(reservarTentativaLogin(email, ip, horario(15))).resolves.toMatchObject({ total: 1 });
  });
});
