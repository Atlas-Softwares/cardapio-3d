import { afterEach, describe, expect, it, vi } from "vitest";
import { agruparEmFolhas, lerCopias, numerosDasMesas, origemDoSite, urlDaMesa, urlDoCardapio } from "./qr-mesas";

/** Cabeçalhos de pedido a partir de um objeto simples. */
const cab = (valores: Record<string, string>) => new Headers(valores);

describe("lerCopias", () => {
  it("aceita só 1, 2 ou 4 e cai para 1", () => {
    expect(lerCopias("2")).toBe(2);
    expect(lerCopias("4")).toBe(4);
    expect(lerCopias("3")).toBe(1);
    expect(lerCopias("abc")).toBe(1);
    expect(lerCopias(undefined)).toBe(1);
  });
});

describe("origemDoSite", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("prefere a URL configurada do site", () => {
    expect(origemDoSite(cab({ host: "outro.test" }), "https://cardapio.example/qualquer")).toBe("https://cardapio.example");
  });

  it("ignora URL configurada inválida e usa o host do pedido", () => {
    expect(origemDoSite(cab({ host: "loja.test:3000" }), "javascript:alert(1)")).toBe("http://loja.test:3000");
    expect(origemDoSite(cab({ host: "loja.test" }), "não é url")).toBe("http://loja.test");
  });

  it("usa x-forwarded-host e x-forwarded-proto do proxy", () => {
    expect(origemDoSite(cab({ host: "interno:3000", "x-forwarded-host": "cardapio.test", "x-forwarded-proto": "https" }), ""))
      .toBe("https://cardapio.test");
  });

  it("recusa host malformado", () => {
    expect(origemDoSite(cab({ host: "mal/host@x" }), "")).toBe("http://localhost:3000");
  });

  it("ignora host e protocolo encaminhados em produção e prioriza o domínio configurado", () => {
    vi.stubEnv("NODE_ENV", "production");
    const pedido = cab({ host: "loja.test", "x-forwarded-host": "outro.test", "x-forwarded-proto": "http" });
    expect(origemDoSite(pedido, "https://cardapio.test")).toBe("https://cardapio.test");
    expect(origemDoSite(pedido, "")).toBe("https://loja.test");
  });
});

describe("urlDoCardapio", () => {
  it("monta o endereço público do restaurante", () => {
    expect(urlDoCardapio("https://cardapio.test", "bistro-aurora")).toBe("https://cardapio.test/bistro-aurora");
  });
});

describe("cartões por mesa", () => {
  it("monta a URL com a mesa e numera de 1 até a quantidade", () => {
    expect(urlDaMesa("https://cardapio.test", "bistrô aurora", 12)).toBe("https://cardapio.test/bistr%C3%B4%20aurora?mesa=12");
    expect(numerosDasMesas(3)).toEqual([1, 2, 3]);
  });

  it("acrescenta a assinatura da mesa (t) quando há token", () => {
    expect(urlDaMesa("https://cardapio.test", "casa", 3, "AbC_-9")).toBe("https://cardapio.test/casa?mesa=3&t=AbC_-9");
    expect(urlDaMesa("https://cardapio.test", "casa", 3, null)).toBe("https://cardapio.test/casa?mesa=3");
  });

  it("agrupa os cartões em folhas, com a última incompleta", () => {
    expect(agruparEmFolhas([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(agruparEmFolhas([1, 2, 3], 4)).toEqual([[1, 2, 3]]);
    expect(agruparEmFolhas([1, 2], 1)).toEqual([[1], [2]]);
  });
});
