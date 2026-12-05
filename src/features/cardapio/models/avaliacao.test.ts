import { describe, expect, it } from "vitest";

import { validarLinkAvaliacao } from "./avaliacao";

describe("validarLinkAvaliacao", () => {
  it("aceita links https do Google", () => {
    expect(validarLinkAvaliacao("https://g.page/r/abc123/review")).toBe("https://g.page/r/abc123/review");
    expect(validarLinkAvaliacao("https://search.google.com/local/writereview?placeid=X")).toBe(
      "https://search.google.com/local/writereview?placeid=X",
    );
    expect(validarLinkAvaliacao("https://www.google.com.br/maps/place/x")).toBe("https://www.google.com.br/maps/place/x");
    expect(validarLinkAvaliacao("  https://maps.app.goo.gl/abc  ")).toBe("https://maps.app.goo.gl/abc");
  });

  it("recusa link vazio ou malformado", () => {
    expect(validarLinkAvaliacao(undefined)).toBeNull();
    expect(validarLinkAvaliacao(null)).toBeNull();
    expect(validarLinkAvaliacao("")).toBeNull();
    expect(validarLinkAvaliacao("não é url")).toBeNull();
  });

  it("recusa protocolos diferentes de https", () => {
    expect(validarLinkAvaliacao("http://g.page/r/abc/review")).toBeNull();
    expect(validarLinkAvaliacao("javascript:alert(1)")).toBeNull();
    expect(validarLinkAvaliacao("data:text/html,oi")).toBeNull();
  });

  it("recusa domínios fora do Google, inclusive os parecidos", () => {
    expect(validarLinkAvaliacao("https://exemplo.com/review")).toBeNull();
    expect(validarLinkAvaliacao("https://falsogoogle.com/review")).toBeNull();
    expect(validarLinkAvaliacao("https://google.com.golpe.net/review")).toBeNull();
  });

  it("recusa usuário/senha embutidos e portas fora do padrão", () => {
    expect(validarLinkAvaliacao("https://google.com@golpe.net/")).toBeNull();
    expect(validarLinkAvaliacao("https://user:senha@g.page/r/abc")).toBeNull();
    expect(validarLinkAvaliacao("https://g.page:8443/r/abc")).toBeNull();
  });
});
