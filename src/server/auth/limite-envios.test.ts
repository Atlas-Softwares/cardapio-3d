// @vitest-environment node

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { fecharBanco, obterBanco } from "../db/cliente";
import { tentativasLogin } from "../db/schema";
import {
  formatarEspera, JANELA_BYTES_MS, JANELA_ENVIOS_MS, LIMITE_BYTES_DIA, LIMITE_ENVIOS_HORA, LimiteEnvioError, motivoDoLimite,
  reservarEnvio,
} from "./limite-envios";
import { consumirJanela } from "./limite-janela";

const inicio = new Date("2026-12-26T12:00:00Z");
const depois = (ms: number) => new Date(inicio.getTime() + ms);

/** Põe o contador do admin num total, como se já tivesse enviado antes. */
async function contador(tipo: "arquivos" | "bytes", usuarioId: string, total: number, janela: number) {
  await (await obterBanco()).insert(tentativasLogin).values({ chave: `envio:${tipo}:${usuarioId}`, total, expiraEm: depois(janela) });
}

/** Total gravado no contador. */
async function total(tipo: "arquivos" | "bytes", usuarioId: string) {
  const [linha] = await (await obterBanco()).select().from(tentativasLogin)
    .where(eq(tentativasLogin.chave, `envio:${tipo}:${usuarioId}`));
  return linha?.total;
}

afterEach(async () => { await (await obterBanco()).delete(tentativasLogin); });
afterAll(fecharBanco);

describe("limite de envios por admin", () => {
  it("soma 1 arquivo na hora e o tamanho no dia, separado por admin", async () => {
    const [a, b] = [randomUUID(), randomUUID()];
    await reservarEnvio(a, 5_000_000, inicio);
    await reservarEnvio(a, 1_000_000, inicio);
    await reservarEnvio(b, 7, inicio);
    expect([await total("arquivos", a), await total("bytes", a)]).toEqual([2, 6_000_000]);
    expect([await total("arquivos", b), await total("bytes", b)]).toEqual([1, 7]);
  });

  it("recusa o arquivo 121 da hora com o tempo de espera, e reabre depois da janela", async () => {
    const admin = randomUUID();
    await contador("arquivos", admin, LIMITE_ENVIOS_HORA, JANELA_ENVIOS_MS);
    const recusa = reservarEnvio(admin, 10, depois(JANELA_ENVIOS_MS - 5 * 60_000));
    await expect(recusa).rejects.toBeInstanceOf(LimiteEnvioError);
    await expect(recusa).rejects.toThrow("Limite de envios: 120 arquivos por hora. Tente de novo em 5 minutos.");
    // Recusado na hora, nada entra no volume do dia.
    expect(await total("bytes", admin)).toBeUndefined();
    await expect(reservarEnvio(admin, 10, depois(JANELA_ENVIOS_MS))).resolves.toBeUndefined();
  });

  it("recusa quando o volume do dia passaria de 2 GB, sem somar o arquivo recusado", async () => {
    const admin = randomUUID();
    await contador("bytes", admin, LIMITE_BYTES_DIA - 1_000, JANELA_BYTES_MS);
    await expect(reservarEnvio(admin, 1_001, inicio))
      .rejects.toThrow("Limite de envios: 2 GB de arquivos por dia. Tente de novo em 24 horas.");
    expect(await total("bytes", admin)).toBe(LIMITE_BYTES_DIA - 1_000);
    await reservarEnvio(admin, 1_000, inicio);
    expect(await total("bytes", admin)).toBe(LIMITE_BYTES_DIA);
  });

  it("recusa tamanho inválido antes de contar", async () => {
    const admin = randomUUID();
    for (const bytes of [0, -1, 1.5, Number.NaN, LIMITE_BYTES_DIA + 1]) {
      await expect(reservarEnvio(admin, bytes, inicio)).rejects.toThrow("Arquivo inválido.");
    }
    expect(await total("arquivos", admin)).toBeUndefined();
  });

  it("explica a recusa sem somar nada", async () => {
    const admin = randomUUID();
    expect(await motivoDoLimite(admin, 3, 10_000_000, inicio)).toBeUndefined();
    await contador("arquivos", admin, LIMITE_ENVIOS_HORA - 2, JANELA_ENVIOS_MS);
    expect(await motivoDoLimite(admin, 2, 1, inicio)).toBeUndefined();
    expect(await motivoDoLimite(admin, 3, 1, inicio)).toMatch(/^Limite de envios: 120 arquivos por hora/);
    expect(await total("arquivos", admin)).toBe(LIMITE_ENVIOS_HORA - 2);
    const outro = randomUUID();
    await contador("bytes", outro, LIMITE_BYTES_DIA - 10, JANELA_BYTES_MS);
    expect(await motivoDoLimite(outro, 1, 11, inicio)).toMatch(/^Limite de envios: 2 GB de arquivos por dia/);
    // Janela vencida não recusa.
    expect(await motivoDoLimite(outro, 1, 11, depois(JANELA_BYTES_MS))).toBeUndefined();
  });

  it("formata a espera em minutos até 1 hora e em horas acima disso", () => {
    expect(formatarEspera(1_000)).toBe("1 minuto");
    expect(formatarEspera(61_000)).toBe("2 minutos");
    expect(formatarEspera(60 * 60_000)).toBe("60 minutos");
    expect(formatarEspera(60 * 60_000 + 1)).toBe("2 horas");
  });
});

describe("consumirJanela com quantidade", () => {
  it("com quantidade 1 mantém o limite antigo, e quantidade acima do limite nunca passa", async () => {
    const chave = `teste:${randomUUID()}`;
    for (let i = 0; i < 3; i++) expect(await consumirJanela(chave, 3, inicio, 60_000)).toBeNull();
    expect(await consumirJanela(chave, 3, inicio, 60_000)).toBe(60_000);
    expect(await consumirJanela(`teste:${randomUUID()}`, 3, inicio, 60_000, 4)).toBe(60_000);
    await expect(consumirJanela(chave, 3, inicio, 60_000, 0)).rejects.toThrow("Quantidade inválida");
  });

  it("soma quantidades e recusa a que passaria do limite, liberando de novo quando a janela vence", async () => {
    const chave = `teste:${randomUUID()}`;
    expect(await consumirJanela(chave, 10, inicio, 60_000, 6)).toBeNull();
    expect(await consumirJanela(chave, 10, inicio, 60_000, 5)).toBe(60_000);
    expect(await consumirJanela(chave, 10, inicio, 60_000, 4)).toBeNull();
    expect(await consumirJanela(chave, 10, depois(60_000), 60_000, 10)).toBeNull();
  });
});
