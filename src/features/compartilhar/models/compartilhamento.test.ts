import { describe, expect, it } from "vitest";
import {
  caminhoDoProduto,
  enderecoParaCompartilhar,
  montarCompartilhamento,
  origemConfigurada,
} from "./compartilhamento";

describe("origemConfigurada", () => {
  it("aceita só URL http/https e devolve a origem sem caminho", () => {
    expect(origemConfigurada("https://cardapio.com.br/qualquer/coisa?x=1")).toBe("https://cardapio.com.br");
    expect(origemConfigurada("http://localhost:3001")).toBe("http://localhost:3001");
  });

  it("ignora valor ausente, inválido ou de outro protocolo", () => {
    expect(origemConfigurada("")).toBeUndefined();
    expect(origemConfigurada(undefined)).toBeUndefined();
    expect(origemConfigurada("não é url")).toBeUndefined();
    expect(origemConfigurada("ftp://cardapio.com.br")).toBeUndefined();
    expect(origemConfigurada("javascript:alert(1)")).toBeUndefined();
  });
});

describe("caminhoDoProduto", () => {
  it("codifica os slugs", () => {
    expect(caminhoDoProduto("demo", "pao-de-queijo")).toBe("/demo/pao-de-queijo");
    expect(caminhoDoProduto("a b", "c/d")).toBe("/a%20b/c%2Fd");
  });
});

describe("montarCompartilhamento", () => {
  const restaurante = { slug: "demo", nome: "Restaurante Demonstração" };
  const produto = { slug: "pao-de-queijo", nome: "Pão de queijo" };

  it("título, texto curto e URL canônica com o domínio configurado", () => {
    expect(montarCompartilhamento(restaurante, produto, "R$ 18,00", "https://cardapio.com.br")).toEqual({
      titulo: "Pão de queijo — Restaurante Demonstração",
      texto: "Pão de queijo por R$ 18,00 no cardápio de Restaurante Demonstração.",
      caminho: "/demo/pao-de-queijo",
      url: "https://cardapio.com.br/demo/pao-de-queijo",
    });
  });

  it("sem domínio configurado fica só o caminho", () => {
    expect(montarCompartilhamento(restaurante, produto, "R$ 18,00", undefined).url).toBeUndefined();
  });
});

describe("enderecoParaCompartilhar", () => {
  it("prefere o domínio configurado; sem ele, usa a origem da página", () => {
    const base = { titulo: "t", texto: "x", caminho: "/demo/pudim" };
    expect(enderecoParaCompartilhar({ ...base, url: "https://c.com/demo/pudim" }, "http://127.0.0.1:3001")).toBe("https://c.com/demo/pudim");
    expect(enderecoParaCompartilhar(base, "http://127.0.0.1:3001")).toBe("http://127.0.0.1:3001/demo/pudim");
  });
});
