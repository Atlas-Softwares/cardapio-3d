import { describe, expect, it } from "vitest";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import { atualizarModelo, conferirGlb, medidasValidas } from "./conferencia-escala";

const dimensoes = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };
const modelo: Modelo3D = {
  glbUrl: "/prato.glb",
  posterUrl: "/prato.png",
  dimensoes,
  validacaoEscala: "validada-aparelho",
  arHabilitado: true,
  origem: "demonstrativo",
};

describe("medidasValidas", () => {
  it("aceita medidas positivas e finitas", () => {
    expect(medidasValidas(dimensoes)).toBe(true);
  });

  it.each([0, -1, NaN, Infinity])("rejeita a medida %s em qualquer eixo", (valor) => {
    expect(medidasValidas({ ...dimensoes, larguraCm: valor })).toBe(false);
    expect(medidasValidas({ ...dimensoes, profundidadeCm: valor })).toBe(false);
    expect(medidasValidas({ ...dimensoes, alturaCm: valor })).toBe(false);
  });
});

describe("conferirGlb", () => {
  it("pula a conferência sem medição ou com cadastro inválido", () => {
    expect(conferirGlb(undefined, dimensoes)).toBeUndefined();
    expect(conferirGlb(dimensoes, { ...dimensoes, alturaCm: 0 })).toBeUndefined();
  });

  it("confere a tolerância relativa de cada eixo", () => {
    expect(conferirGlb({ ...dimensoes, alturaCm: 2.55 }, dimensoes)?.status).toBe("validada-arquivo");
    expect(conferirGlb({ ...dimensoes, alturaCm: 2.56 }, dimensoes)).toMatchObject({
      status: "reprovada",
      eixos: expect.arrayContaining([expect.objectContaining({ eixo: "alturaCm", aprovado: false })]),
    });
  });
});

describe("atualizarModelo", () => {
  it("invalida a conferência anterior e desliga AR após mudança de medidas", () => {
    const novasMedidas = { ...dimensoes, larguraCm: 30 };
    expect(atualizarModelo(modelo, novasMedidas)).toMatchObject({
      dimensoes: novasMedidas,
      validacaoEscala: "pendente",
      arHabilitado: false,
    });
  });

  it("reprova a divergência do GLB e desliga AR mesmo após validação no aparelho", () => {
    expect(atualizarModelo(modelo, dimensoes, { ...dimensoes, alturaCm: 4 })).toMatchObject({
      validacaoEscala: "reprovada",
      arHabilitado: false,
    });
  });

  it("mantém a conferência pendente quando só o GLB foi medido e há USDZ", () => {
    const comUsdz = { ...modelo, validacaoEscala: "pendente" as const, usdzUrl: "/prato.usdz" };
    expect(atualizarModelo(comUsdz, dimensoes, dimensoes).validacaoEscala).toBe("pendente");
  });

  it("preserva a validação no aparelho quando as medidas continuam compatíveis", () => {
    expect(atualizarModelo(modelo, { ...dimensoes }, dimensoes)).toBe(modelo);
  });

  it("valida o GLB compatível sem religar AR desativado", () => {
    const desativado = { ...modelo, validacaoEscala: "pendente" as const, arHabilitado: false };
    expect(atualizarModelo(desativado, dimensoes, dimensoes)).toMatchObject({
      validacaoEscala: "validada-arquivo",
      arHabilitado: false,
    });
  });
});
