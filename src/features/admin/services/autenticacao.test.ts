import { afterEach, describe, expect, it, vi } from "vitest";
import { autenticar, criarSessao, DURACAO_SESSAO, lerSessao } from "./autenticacao";

afterEach(() => vi.unstubAllEnvs());

describe("autenticação mock", () => {
  it.each([
    ["demo", "Demo-Mock-2026!"],
    ["bistro-aurora", "Aurora-Mock-2026!"],
    ["cantina-da-praca", "Cantina-Mock-2026!"],
  ])("vincula as credenciais de %s a uma única conta", (slug, senha) => {
    expect(autenticar(` ADMIN@${slug}.EXAMPLE `, senha)).toEqual({ restauranteSlug: slug });
    expect(autenticar(`admin@${slug}.example`, "senha incorreta")).toBeNull();
  });

  it("rejeita sessão vencida e alteração do restaurante no cookie", () => {
    const token = criarSessao({ restauranteSlug: "demo" }, 1_000)!;
    expect(lerSessao(token, 1_001)).toEqual({ restauranteSlug: "demo" });
    expect(lerSessao(token.replace("demo", "bistro-aurora"), 1_001)).toBeNull();
    expect(lerSessao(token, 1_000 + DURACAO_SESSAO * 1_000)).toBeNull();
  });

  it("exige uma chave configurada em produção", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    expect(criarSessao({ restauranteSlug: "demo" })).toBeNull();
    vi.stubEnv("ADMIN_SESSION_SECRET", "chave-de-teste-com-mais-de-trinta-e-dois-caracteres");
    expect(lerSessao(criarSessao({ restauranteSlug: "demo" })!)).toEqual({ restauranteSlug: "demo" });
  });
});
