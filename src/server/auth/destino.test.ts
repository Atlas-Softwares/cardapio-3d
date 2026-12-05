import { describe, expect, it } from "vitest";
import { destinoDaSessao } from "./destino";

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

  it("senha temporária vai para a troca antes de qualquer área", () => {
    expect(destinoDaSessao(sessao("restaurante", true))).toBe("/painel/trocar-senha");
    expect(destinoDaSessao(sessao("plataforma", true))).toBe("/painel/trocar-senha");
  });
});
