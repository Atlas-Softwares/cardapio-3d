import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { COOKIE_PAINEL, criarSessao } from "@/features/admin/services/autenticacao";
import { config, proxy } from "./proxy";

describe("proxy do painel", () => {
  it("limita o matcher ao painel e deixa a entrada disponível", () => {
    expect(config.matcher).toBe("/painel/:path*");
    expect(proxy(new NextRequest("https://cardapio.test/painel/entrar")).headers.get("x-middleware-next")).toBe("1");
  });

  it("redireciona acesso sem sessão e rejeita token forjado", () => {
    expect(proxy(new NextRequest("https://cardapio.test/painel")).headers.get("location")).toBe("https://cardapio.test/painel/entrar");
    const request = new NextRequest("https://cardapio.test/painel/produtos", { headers: { cookie: `${COOKIE_PAINEL}=invalido` } });
    expect(proxy(request).headers.get("location")).toBe("https://cardapio.test/painel/entrar");
  });

  it("permite a rota protegida com cookie assinado", () => {
    const token = criarSessao({ restauranteSlug: "demo" });
    const request = new NextRequest("https://cardapio.test/painel", { headers: { cookie: `${COOKIE_PAINEL}=${token}` } });
    expect(proxy(request).headers.get("x-middleware-next")).toBe("1");
  });
});
