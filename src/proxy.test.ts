// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dublês = vi.hoisted(() => ({ sessao: vi.fn(), existe: vi.fn() }));
vi.mock("@/server/auth/sessao", () => ({ COOKIE_SESSAO: "cardapio_sessao", lerSessaoPorToken: dublês.sessao }));
vi.mock("@/server/repositorios/existencia", () => ({ produtoPublicadoExiste: dublês.existe }));

import { config, proxy } from "./proxy";

/** Cria a requisição de teste para o caminho informado. */
function requisicao(caminho: string) {
  return new NextRequest(`https://cardapio.test${caminho}`);
}

beforeEach(() => {
  dublês.sessao.mockReset().mockResolvedValue(null);
  dublês.existe.mockReset().mockResolvedValue(true);
});

describe("proxy", () => {
  it("cobre o painel, a plataforma e as páginas de produto", () => {
    expect(config.matcher).toEqual(["/painel/:path*", "/plataforma/:path*", "/:restaurante/:produto"]);
  });

  it("painel sem sessão redireciona para a entrada, sem consultar produtos", async () => {
    const resposta = await proxy(requisicao("/painel/produtos"));
    expect(resposta.headers.get("location")).toBe("https://cardapio.test/painel/entrar");
    expect(dublês.existe).not.toHaveBeenCalled();
  });

  it("/painel/entrar continua público mesmo tendo dois segmentos", async () => {
    expect((await proxy(requisicao("/painel/entrar"))).headers.get("x-middleware-next")).toBe("1");
    expect(dublês.existe).not.toHaveBeenCalled();
  });

  it.each([
    ["restaurante", false, "/painel/qr-mesas", null],
    ["restaurante", false, "/painel/trocar-senha", "/painel"],
    ["restaurante", true, "/painel/trocar-senha/", null],
    ["restaurante", true, "/painel/qr-mesas", "/painel/trocar-senha"],
    ["plataforma", false, "/plataforma/restaurantes", null],
    ["plataforma", false, "/painel", "/plataforma"],
    ["plataforma", true, "/plataforma", "/painel/entrar"],
  ] as const)("aplica papel %s e troca obrigatória %s em %s", async (papel, trocaObrigatoria, caminho, destino) => {
    dublês.sessao.mockResolvedValue({ papel, trocaObrigatoria });
    const resposta = await proxy(new NextRequest(`https://cardapio.test${caminho}`, {
      headers: { cookie: "cardapio_sessao=token-de-teste" },
    }));
    expect(dublês.sessao).toHaveBeenCalledWith("token-de-teste");
    expect(dublês.existe).not.toHaveBeenCalled();
    if (destino) {
      expect(resposta.status).toBe(307);
      expect(resposta.headers.get("location")).toBe(`https://cardapio.test${destino}`);
    } else {
      expect(resposta.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("produto existente segue; inexistente vira 404 por rewrite", async () => {
    expect((await proxy(requisicao("/demo/abacate-demonstrativo"))).headers.get("x-middleware-next")).toBe("1");
    dublês.existe.mockResolvedValue(false);
    const resposta = await proxy(requisicao("/demo/nao-existe"));
    expect(resposta.headers.get("x-middleware-rewrite")).toBe("https://cardapio.test/__nao-encontrado/produto/inexistente");
    expect(dublês.sessao).not.toHaveBeenCalled();
  });
});
