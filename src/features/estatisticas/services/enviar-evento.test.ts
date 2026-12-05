import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const evento = { restaurante: "demo", produto: "prato", tipo: "abrir-3d" } as const;

/** Recarrega o módulo para zerar a memória da página entre os cenários. */
async function carregar() {
  vi.resetModules();
  return (await import("./enviar-evento")).enviarEvento;
}

describe("enviarEvento", () => {
  const sendBeacon = vi.fn(() => true);

  beforeEach(() => {
    sessionStorage.clear();
    sendBeacon.mockReset().mockReturnValue(true);
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, value: sendBeacon });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "sendBeacon");
  });

  it("envia só o evento, uma vez por prato e tipo na aba", async () => {
    const enviar = await carregar();
    enviar(evento);
    enviar(evento);
    enviar({ ...evento, tipo: "abrir-ar" });
    expect(sendBeacon).toHaveBeenCalledTimes(2);
    expect(sendBeacon).toHaveBeenCalledWith("/api/eventos", JSON.stringify(evento));
    expect(sessionStorage.getItem("cardapio:evento:demo/prato/abrir-3d")).toBe("1");
  });

  it("não reenvia ao voltar para a página na mesma aba", async () => {
    (await carregar())(evento);
    (await carregar())(evento);
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("tenta de novo se o navegador recusou a fila", async () => {
    const enviar = await carregar();
    sendBeacon.mockReturnValueOnce(false);
    enviar(evento);
    enviar(evento);
    expect(sendBeacon).toHaveBeenCalledTimes(2);
  });

  it("sem sessionStorage, deduplica na memória da página", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("bloqueado"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("bloqueado"); });
    const enviar = await carregar();
    enviar(evento);
    enviar(evento);
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("não faz nada sem sendBeacon", async () => {
    Reflect.deleteProperty(navigator, "sendBeacon");
    const enviar = await carregar();
    expect(() => enviar(evento)).not.toThrow();
    expect(sessionStorage.length).toBe(0);
  });
});
