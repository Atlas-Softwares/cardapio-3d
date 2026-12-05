import type { Modelo3D } from "@/shared/types/modelo-3d";

/** Verifica se o cadastro permite oferecer AR para o modelo. */
export function podeOferecerAr(modelo: Modelo3D): boolean {
  return modelo.arHabilitado && modelo.glbUrl.trim() !== "" &&
    modelo.validacaoEscala !== "reprovada";
}

/** Configura os modos de AR e o posicionamento com escala fixa. */
export function atributosAr(modelo: Modelo3D) {
  return {
    "ar-modes": "webxr scene-viewer quick-look",
    "ar-scale": "fixed",
    "ar-placement": "floor",
    ...(modelo.usdzUrl ? { "ios-src": modelo.usdzUrl } : {}),
  } as const;
}
