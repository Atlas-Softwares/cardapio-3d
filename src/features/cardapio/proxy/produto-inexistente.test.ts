// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

// A consulta real usa o banco; aqui cada teste injeta a resposta.
vi.mock("@/server/repositorios/existencia", () => ({ produtoPublicadoExiste: vi.fn() }));

import { CAMINHO_NAO_ENCONTRADO, respostaProdutoInexistente } from "./produto-inexistente";

/** Cria a requisição de teste para o caminho informado. */
function requisicao(caminho: string) {
  return new NextRequest(`https://cardapio.test${caminho}`);
}

describe("respostaProdutoInexistente", () => {
  it("produto inexistente: reescreve para um caminho sem rota (404), sem mudar a URL", async () => {
    const existe = vi.fn().mockResolvedValue(false);
    const resposta = await respostaProdutoInexistente(requisicao("/demo/nao-existe"), existe);
    expect(existe).toHaveBeenCalledWith("demo", "nao-existe");
    expect(resposta?.headers.get("x-middleware-rewrite")).toBe(`https://cardapio.test${CAMINHO_NAO_ENCONTRADO}`);
    expect(resposta?.headers.get("location")).toBeNull();
  });

  it("produto existente segue normalmente", async () => {
    const existe = vi.fn().mockResolvedValue(true);
    expect(await respostaProdutoInexistente(requisicao("/demo/abacate-demonstrativo"), existe)).toBeNull();
  });

  it("rotas que não são de produto nem consultam o banco", async () => {
    const existe = vi.fn();
    for (const caminho of ["/demo", "/painel/entrar", "/arquivos/x", "/_next/image", "/demo/logo.svg"]) {
      expect(await respostaProdutoInexistente(requisicao(caminho), existe)).toBeNull();
    }
    expect(existe).not.toHaveBeenCalled();
  });

  it("o caminho de destino não casa com nenhuma rota de produto", () => {
    expect(CAMINHO_NAO_ENCONTRADO.split("/").filter(Boolean)).toHaveLength(3);
  });
});
