import { describe, expect, it } from "vitest";

import { gerarQrAvaliacaoSvg } from "./qr-avaliacao";

describe("gerarQrAvaliacaoSvg", () => {
  it("gera um SVG para link válido", async () => {
    const svg = await gerarQrAvaliacaoSvg("https://g.page/r/abc123/review");
    expect(svg).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    expect(svg).toContain("viewBox");
    // Sem scripts nem conteúdo externo: só caminhos desenhados.
    expect(svg).not.toMatch(/<script|href=/i);
  });

  it("não gera QR sem link ou com link recusado", async () => {
    expect(await gerarQrAvaliacaoSvg(undefined)).toBeNull();
    expect(await gerarQrAvaliacaoSvg("http://g.page/r/abc/review")).toBeNull();
    expect(await gerarQrAvaliacaoSvg("https://golpe.net/review")).toBeNull();
  });
});
