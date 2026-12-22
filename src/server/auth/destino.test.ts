import { describe, expect, it } from "vitest";
import { destinoDaSessao, voltaSegura } from "./destino";

/** Monta uma sessão mínima para o teste. */
function sessao(papel: "restaurante" | "plataforma", trocaObrigatoria = false) {
  return { usuarioId: "u1", expiraEm: new Date(), papel, trocaObrigatoria };
}

describe("destinoDaSessao", () => {
  it("manda cada sessão para a sua área", () => {
    expect(destinoDaSessao(null)).toBe("/painel/entrar");
    expect(destinoDaSessao(sessao("restaurante"))).toBe("/painel");
    expect(destinoDaSessao(sessao("plataforma"))).toBe("/plataforma");
  });

  it("restringe a troca de senha temporária às contas de restaurante", () => {
    expect(destinoDaSessao(sessao("restaurante", true))).toBe("/painel/trocar-senha");
    expect(destinoDaSessao(sessao("plataforma", true))).toBe("/painel/entrar");
  });
});

describe("voltaSegura", () => {
  it("devolve ao /painel com os parâmetros do QR", () => {
    expect(voltaSegura("/painel?restaurante=demo&produto=risoto", "/painel")).toBe("/painel?restaurante=demo&produto=risoto");
  });

  it.each([
    ["outro caminho", "/plataforma?x=1"],
    ["subpágina", "/painel/qr-mesas?x=1"],
    ["outro domínio", "//evil.example/painel?x=1"],
    ["URL absoluta", "https://evil.example/painel?x=1"],
    ["barra invertida", "/painel?x=1\\evil"],
    ["quebra de linha", "/painel?x=1\nLocation: x"],
    ["sem parâmetros", "/painel"],
    ["valor ausente", null],
  ])("recusa %s e usa o destino normal", (_caso, volta) => {
    expect(voltaSegura(volta, "/painel")).toBe("/painel");
  });

  it("não troca o destino de quem precisa trocar a senha ou é da plataforma", () => {
    expect(voltaSegura("/painel?produto=risoto", "/painel/trocar-senha")).toBe("/painel/trocar-senha");
    expect(voltaSegura("/painel?produto=risoto", "/plataforma")).toBe("/plataforma");
  });
});
