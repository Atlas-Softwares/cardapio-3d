import type { Modelo3D } from "@/shared/types/modelo-3d";

/** Verifica se o cadastro permite oferecer AR para o modelo. */
export function podeOferecerAr(modelo: Modelo3D): boolean {
  return modelo.arHabilitado && modelo.glbUrl.trim() !== "" &&
    modelo.validacaoEscala !== "reprovada";
}

/**
 * Configura os modos de AR e o posicionamento com escala fixa.
 * DECISÃO: xr-environment liga a estimativa de luz do WebXR (Android): o prato recebe a luz
 * do ambiente real. Scene Viewer e Quick Look fazem a própria iluminação.
 */
export function atributosAr(modelo: Modelo3D) {
  return {
    "ar-modes": "webxr scene-viewer quick-look",
    "ar-scale": "fixed",
    "ar-placement": "floor",
    "xr-environment": true,
    ...(modelo.usdzUrl ? { "ios-src": modelo.usdzUrl } : {}),
  } as const;
}
