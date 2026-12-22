import { Document } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";
import {
  apoiarNaMesa, calcularEscalaUniforme, conferirDimensoes, escalarModelo, estaApoiadoNaMesa, LIMITE_AVISO_DIVERGENCIA,
  limitesModelo, maiorDivergencia,
  medirModelo, orientarModelo,
} from "./escala";

/** Monta uma cena com hierarquia e uma escala local para testar coordenadas de mundo. */
function modeloDeslocado() {
  const doc = new Document();
  const posicoes = doc.createAccessor().setBuffer(doc.createBuffer()).setType("VEC3")
    .setArray(new Float32Array([0, 0, 0, 0.2, 0.05, 0, 0, 0, 0.3]));
  const mesh = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", posicoes));
  const filho = doc.createNode().setMesh(mesh).setScale([2, 2, 2]);
  doc.createScene().addChild(doc.createNode().setTranslation([1, -2, 3]).addChild(filho));
  return doc;
}

describe("preparo de escala", () => {
  it("mede X/Z/Y em centímetros com transformações da hierarquia", () => {
    const medidas = medirModelo(modeloDeslocado());
    expect(medidas.larguraCm).toBeCloseTo(40);
    expect(medidas.profundidadeCm).toBeCloseTo(60);
    expect(medidas.alturaCm).toBeCloseTo(10);
  });

  it("mede a cena principal e rejeita documentos vazios", () => {
    const doc = modeloDeslocado();
    doc.getRoot().setDefaultScene(doc.createScene());
    expect(() => medirModelo(doc)).toThrow("geometria mensurável");
  });

  it("rejeita documentos sem cena e cenas animadas", () => {
    expect(() => medirModelo(new Document())).toThrow("cena estática");
    const animado = modeloDeslocado();
    animado.createAnimation("Movimento");
    expect(() => medirModelo(animado)).toThrow("cena estática");
  });

  it("aplica a tolerância de 2% por eixo", () => {
    const cadastro = { larguraCm: 10, profundidadeCm: 5, alturaCm: 2 };
    expect(conferirDimensoes({ ...cadastro, larguraCm: 10.2 }, cadastro).status).toBe("validada-arquivo");
    const fora = conferirDimensoes({ ...cadastro, alturaCm: 2.05 }, cadastro);
    expect(fora.status).toBe("reprovada");
    expect(fora.eixos.map(({ aprovado }) => aprovado)).toEqual([true, true, false]);
    expect(() => conferirDimensoes(cadastro, { ...cadastro, alturaCm: 0 })).toThrow();
  });

  it("calibra pela maior dimensão e apoia na mesa", () => {
    const doc = modeloDeslocado();
    const cadastro = { larguraCm: 20, profundidadeCm: 30, alturaCm: 5 };
    const fator = calcularEscalaUniforme(medirModelo(doc), cadastro);
    expect(fator).toBeCloseTo(0.5);
    const calibrado = apoiarNaMesa(escalarModelo(doc, fator));
    expect(conferirDimensoes(medirModelo(calibrado), cadastro).status).toBe("validada-arquivo");
    const { min, max } = limitesModelo(calibrado);
    expect(min[1]).toBeCloseTo(0);
    expect(min[0] + max[0]).toBeCloseTo(0);
    expect(min[2] + max[2]).toBeCloseTo(0);
    expect(calibrado).toBe(doc);
  });

  it("rotaciona antes de medir", () => {
    const rotacionado = orientarModelo(modeloDeslocado(), [0.5, 0.5, -0.5, 0.5]);
    expect(medirModelo(rotacionado).larguraCm).toBeCloseTo(10);
  });

  it("rejeita fatores e dimensões impróprios para calibração", () => {
    const cadastro = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };
    expect(() => calcularEscalaUniforme({ ...cadastro, alturaCm: 0 }, cadastro)).toThrow("dimensões");
    expect(() => calcularEscalaUniforme(cadastro, { ...cadastro, larguraCm: Infinity })).toThrow("dimensões");
    expect(() => escalarModelo(modeloDeslocado(), 0)).toThrow("Fator");
    expect(() => conferirDimensoes(cadastro, cadastro, -0.01)).toThrow("tolerância");
    expect(() => conferirDimensoes(cadastro, cadastro, NaN)).toThrow("tolerância");
  });
});

describe("maiorDivergencia", () => {
  const cadastro = { larguraCm: 20, profundidadeCm: 20, alturaCm: 5 };

  it("devolve a medida mais diferente só quando passa de 10%", () => {
    expect(LIMITE_AVISO_DIVERGENCIA).toBe(0.1);
    expect(maiorDivergencia({ larguraCm: 22, profundidadeCm: 20, alturaCm: 5 }, cadastro)).toBeNull();
    expect(maiorDivergencia({ larguraCm: 23, profundidadeCm: 20, alturaCm: 7 }, cadastro)).toMatchObject({
      eixo: "alturaCm", medidoCm: 7, esperadoCm: 5,
    });
    expect(maiorDivergencia({ larguraCm: 23, profundidadeCm: 20, alturaCm: 5 }, cadastro, 0.2)).toBeNull();
  });

  it("trata medida não numérica do arquivo como divergência e cadastro incompleto como sem aviso", () => {
    expect(maiorDivergencia({ larguraCm: NaN, profundidadeCm: 20, alturaCm: 5 }, cadastro)).toMatchObject({ eixo: "larguraCm" });
    expect(maiorDivergencia(cadastro, { ...cadastro, alturaCm: 0 })).toBeNull();
  });
});

describe("estaApoiadoNaMesa", () => {
  /** Malha de 20 × 20 cm com a base em Y = 0 e o centro na origem, sob um nó deslocável. */
  function malhaCentrada() {
    const doc = new Document();
    const posicoes = doc.createAccessor().setBuffer(doc.createBuffer()).setType("VEC3")
      .setArray(new Float32Array([-0.1, 0, -0.1, 0.1, 0.05, 0.1, -0.1, 0, 0.1, 0.1, 0, -0.1]));
    const no = doc.createNode().setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", posicoes)));
    doc.createScene().addChild(no);
    return { doc, no };
  }

  it("aceita a base em Y = 0 e centralizada, com meio milímetro de folga, e recusa o resto", () => {
    const { doc, no } = malhaCentrada();
    expect(estaApoiadoNaMesa(doc)).toBe(true);
    no.setTranslation([0.0004, 0.0004, -0.0004]);
    expect(estaApoiadoNaMesa(doc)).toBe(true);
    no.setTranslation([0, 0.001, 0]);
    expect(estaApoiadoNaMesa(doc)).toBe(false);
    no.setTranslation([0, -0.001, 0]);
    expect(estaApoiadoNaMesa(doc)).toBe(false);
    no.setTranslation([0.002, 0, 0]);
    expect(estaApoiadoNaMesa(doc)).toBe(false);
    expect(estaApoiadoNaMesa(apoiarNaMesa(doc))).toBe(true);
  });
});
