import { describe, expect, it } from "vitest";
import { lerTemaInicial, validarSlugRestaurante } from "./plataforma";

describe("cadastro de restaurante", () => {
  it("normaliza o endereço e aceita o limite de 80 caracteres", () => {
    expect(validarSlugRestaurante("  Casa-2  ")).toBe("casa-2");
    expect(validarSlugRestaurante("a".repeat(80))).toHaveLength(80);
  });

  it.each(["", "café", "casa--nova", "-casa", "casa-", "a".repeat(81)])("recusa o endereço inválido %j", (slug) => {
    expect(() => validarSlugRestaurante(slug)).toThrow(/Use até 80/);
  });

  it.each(["painel", "plataforma", "arquivos"])("recusa endereço reservado: %s", (slug) => {
    expect(() => validarSlugRestaurante(slug)).toThrow("Este endereço é reservado.");
  });

  it("lê apenas as quatro cores e exige hexadecimal de seis dígitos", () => {
    const tema = { primaria: "#123ABC", secundaria: "#654321", fundo: "#ffffff", texto: "#000000" };
    const dados = new FormData();
    for (const [campo, valor] of Object.entries(tema)) dados.set(campo, valor);
    dados.set("outro", "ignorado");
    expect(lerTemaInicial(dados)).toEqual(tema);
    dados.set("fundo", "#fff");
    expect(() => lerTemaInicial(dados)).toThrow(/Escolha uma cor/);
    dados.delete("fundo");
    expect(() => lerTemaInicial(dados)).toThrow(/Escolha uma cor/);
  });
});
