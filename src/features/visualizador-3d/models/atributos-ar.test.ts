import { describe, expect, it } from "vitest";
import { modelosDemonstrativos } from "../services/modelos-demonstrativos";
import { atributosAr, podeOferecerAr } from "./atributos-ar";

const { modelo } = modelosDemonstrativos[0];

describe("podeOferecerAr", () => {
  it("aceita GLB com AR habilitado e escala pendente ou validada", () => {
    expect(podeOferecerAr(modelo)).toBe(true);
    expect(podeOferecerAr({ ...modelo, validacaoEscala: "pendente" })).toBe(true);
  });

  it("recusa AR desabilitada, GLB ausente e escala reprovada", () => {
    expect(podeOferecerAr({ ...modelo, arHabilitado: false })).toBe(false);
    expect(podeOferecerAr({ ...modelo, glbUrl: " " })).toBe(false);
    expect(podeOferecerAr({ ...modelo, validacaoEscala: "reprovada" })).toBe(false);
  });
});

describe("atributosAr", () => {
  it("trava a escala em uma superfície horizontal e só inclui ios-src quando disponível", () => {
    expect(atributosAr(modelo)).toEqual({
      "ar-modes": "webxr scene-viewer quick-look",
      "ar-scale": "fixed",
      "ar-placement": "floor",
      "xr-environment": true,
    });
    expect(atributosAr({ ...modelo, usdzUrl: "/prato.usdz" })["ios-src"]).toBe("/prato.usdz");
  });
});
