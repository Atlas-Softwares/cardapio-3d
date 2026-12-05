import { beforeEach, describe, expect, it, vi } from "vitest";
import { entrarNoPainel, sairDoPainel } from "./acoes-sessao";
import { COOKIE_PAINEL, DURACAO_SESSAO, lerSessao } from "./autenticacao";

const mocks = vi.hoisted(() => ({ set: vi.fn(), redirect: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.set }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

beforeEach(() => vi.clearAllMocks());

describe("ações de sessão", () => {
  it("mostra erro de credenciais sem gravar cookie", async () => {
    expect(await entrarNoPainel("", new FormData())).toBe("E-mail ou senha inválidos.");
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("grava o cookie HTTP-only e redireciona", async () => {
    const dados = new FormData();
    dados.set("email", "admin@demo.example");
    dados.set("senha", "Demo-Mock-2026!");
    await entrarNoPainel("", dados);
    expect(mocks.set).toHaveBeenCalledWith(COOKIE_PAINEL, expect.any(String), expect.objectContaining({
      httpOnly: true, sameSite: "lax", path: "/painel", maxAge: DURACAO_SESSAO,
    }));
    expect(lerSessao(mocks.set.mock.calls[0][1])).toEqual({ restauranteSlug: "demo" });
    expect(mocks.redirect).toHaveBeenCalledWith("/painel");
  });

  it("expira o cookie no caminho original e retorna à entrada", async () => {
    await sairDoPainel();
    expect(mocks.set).toHaveBeenCalledWith(COOKIE_PAINEL, "", expect.objectContaining({ path: "/painel", maxAge: 0 }));
    expect(mocks.redirect).toHaveBeenCalledWith("/painel/entrar");
  });
});
