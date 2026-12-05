import { describe, expect, it } from "vitest";
import { limitesModelo, medirModelo } from "./escala";
import { gerarPratoTeste } from "./prato-teste";

describe("prato procedural de teste", () => {
  it("gera um prato redondo de 28 cm e 2,5 cm de altura", async () => {
    const modelo = await gerarPratoTeste();
    const { larguraCm, profundidadeCm, alturaCm } = medirModelo(modelo);
    expect(larguraCm).toBeCloseTo(28, 5);
    expect(profundidadeCm).toBeCloseTo(28, 5);
    expect(alturaCm).toBeCloseTo(2.5, 5);
  });

  it("apoia a base em Y = 0 e centraliza o prato em X e Z", async () => {
    const { min, max } = limitesModelo(await gerarPratoTeste());
    expect(min[1]).toBe(0);
    expect(min[0] + max[0]).toBeCloseTo(0, 7);
    expect(min[2] + max[2]).toBeCloseTo(0, 7);
  });

  it("identifica o recurso de teste no nó e nos materiais", async () => {
    const raiz = (await gerarPratoTeste()).getRoot();
    expect(raiz.listNodes().map((no) => no.getName())).toEqual(["Prato de teste de escala — 28 cm"]);
    expect(raiz.listMaterials().map((material) => material.getName())).toEqual([
      "Porcelana — recurso de teste",
      "Marcas de escala — recurso de teste",
    ]);
  });
});
