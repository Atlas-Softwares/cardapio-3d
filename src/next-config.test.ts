// @vitest-environment node
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("cache dos modelos estáticos", () => {
  it.each(["prato.glb", "prato.usdz", "capa.webp"])("aplica validade limitada a %s em /modelos", async (arquivo) => {
    const resposta = await unstable_getResponseFromNextConfig({
      nextConfig, url: "https://cardapio.test/modelos/demo/" + arquivo,
    });
    expect(resposta.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(resposta.headers.get("content-security-policy")).toBeTruthy();
  });

  it("deixa /arquivos aplicar sua política de autorização e cache", async () => {
    const resposta = await unstable_getResponseFromNextConfig({
      nextConfig, url: "https://cardapio.test/arquivos/restaurante/produto/prato.glb",
    });
    expect(resposta.headers.get("cache-control")).toBeNull();
  });
});
