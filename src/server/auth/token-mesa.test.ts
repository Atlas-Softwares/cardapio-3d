// @vitest-environment node

import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { conferirTokenMesa, gerarTokenMesa, pareceTokenMesa, reiniciarAvisoSegredo, segredoDosQr, TAMANHO_MINIMO_SEGREDO } from "./token-mesa";

const segredo = "s".repeat(TAMANHO_MINIMO_SEGREDO);

afterEach(() => {
  reiniciarAvisoSegredo();
  vi.restoreAllMocks();
});

describe("token da mesa", () => {
  it("gera 22 caracteres base64url, fixos por restaurante, versão e mesa", () => {
    const token = gerarTokenMesa("casa", 1, 7, segredo)!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(gerarTokenMesa("casa", 1, 7, segredo)).toBe(token);
    expect(gerarTokenMesa("casa", 1, 8, segredo)).not.toBe(token);
    expect(gerarTokenMesa("casa", 2, 7, segredo)).not.toBe(token);
    expect(gerarTokenMesa("outra", 1, 7, segredo)).not.toBe(token);
    expect(gerarTokenMesa("casa", 1, 7, "o".repeat(TAMANHO_MINIMO_SEGREDO))).not.toBe(token);
  });

  it("aceita só o token da mesma mesa, restaurante, versão e segredo", () => {
    const token = gerarTokenMesa("casa", 1, 7, segredo)!;
    expect(conferirTokenMesa("casa", 1, 7, token, segredo)).toBe(true);
    expect(conferirTokenMesa("casa", 1, 8, token, segredo)).toBe(false);
    expect(conferirTokenMesa("casa", 2, 7, token, segredo)).toBe(false);
    expect(conferirTokenMesa("outra", 1, 7, token, segredo)).toBe(false);
    expect(conferirTokenMesa("casa", 1, 7, token, "o".repeat(TAMANHO_MINIMO_SEGREDO))).toBe(false);
    for (const invalido of [undefined, null, 7, "", "curto", `${token}a`, `${token.slice(0, 21)}+`, token.replace(/./, "!")]) {
      expect(conferirTokenMesa("casa", 1, 7, invalido, segredo)).toBe(false);
      expect(pareceTokenMesa(invalido)).toBe(false);
    }
    expect(pareceTokenMesa(token)).toBe(true);
  });

  it("tokens v1 (sem a versão do restaurante) deixam de valer", () => {
    const v1 = createHmac("sha256", segredo).update("mesa:v1:casa:7").digest().subarray(0, 16).toString("base64url");
    expect(conferirTokenMesa("casa", 1, 7, v1, segredo)).toBe(false);
  });

  it("sem segredo não gera nem aceita token", () => {
    expect(gerarTokenMesa("casa", 1, 7, null)).toBeNull();
    expect(conferirTokenMesa("casa", 1, 7, gerarTokenMesa("casa", 1, 7, segredo), null)).toBe(false);
  });
});

describe("segredo dos QRs", () => {
  it("usa o segredo configurado com o tamanho mínimo", () => {
    expect(segredoDosQr({ CARDAPIO_SEGREDO_QR: ` ${segredo} `, NODE_ENV: "production" })).toBe(segredo);
  });

  it("na produção real, sem segredo válido, desliga os chamados e avisa uma vez", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(segredoDosQr({ NODE_ENV: "production" })).toBeNull();
    expect(segredoDosQr({ NODE_ENV: "production", CARDAPIO_SEGREDO_QR: "curto" })).toBeNull();
    expect(erro).toHaveBeenCalledTimes(1);
    expect(erro.mock.calls[0][0]).toContain("os chamados de mesa ficam desligados");
  });

  it("em dev e na demonstração local usa o segredo de desenvolvimento com aviso", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const dev = segredoDosQr({ NODE_ENV: "development" });
    expect(dev).toMatch(/desenvolvimento/);
    expect(aviso.mock.calls[0][0]).toContain("não está configurado");
    reiniciarAvisoSegredo();
    expect(segredoDosQr({ NODE_ENV: "production", CARDAPIO_BANCO_LOCAL: "1", CARDAPIO_SEGREDO_QR: "curto" })).toBe(dev);
    expect(aviso.mock.calls[1][0]).toContain("tem menos de 32 caracteres");
  });

  it("nos testes não polui o console", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(segredoDosQr({ NODE_ENV: "test" })).toMatch(/desenvolvimento/);
    expect(aviso).not.toHaveBeenCalled();
  });
});
