import { expect, it } from "vitest";
import { gerarQrCardapioSvg } from "./qr-cardapio";

it("gera um SVG preto sobre branco cuja matriz depende do endereço público", async () => {
  const aurora = await gerarQrCardapioSvg("https://cardapio.test/aurora");
  const cantina = await gerarQrCardapioSvg("https://cardapio.test/cantina");
  expect(aurora).toMatch(/<svg .+viewBox=/);
  expect(aurora).toContain('fill="#ffffff"');
  expect(aurora).toContain('stroke="#000000"');
  expect(cantina).not.toBe(aurora);
});
