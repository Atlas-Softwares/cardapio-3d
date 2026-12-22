// Palco do model-viewer (4.x): luz, sombra, cor e câmera iguais no cardápio e no painel.
// Atributos conferidos em node_modules/@google/model-viewer/src/features (environment.ts,
// controls.ts e ar.ts).

/**
 * Ambiente de iluminação (environment-image).
 * DECISÃO: "neutral" é o estúdio gerado pelo próprio model-viewer, sem baixar arquivo.
 * Para trocar por um HDR de interior (ex.: Poly Haven, CC0, 1k), coloque o arquivo em
 * public/ambientes/ e troque este valor pelo caminho (ex.: "/ambientes/restaurante-1k.hdr");
 * o next.config já serve /ambientes com cache longo. Como o atributo só existe no
 * <model-viewer>, que monta depois de "Girar em 3D", o ambiente não pesa no LCP.
 */
// Comfy Café (Sergej Majboroda), Poly Haven, CC0: https://polyhaven.com/a/comfy_cafe (1k, 1,6 MB).
export const AMBIENTE_PALCO = "/ambientes/comfy-cafe-1k-v1.hdr";

/** Ângulos da câmera (theta phi raio): 0deg em phi é olhar de cima, 90deg é de lado. */
export const CAMERA_PALCO = {
  /** Cliente sentado à mesa, olhando o prato de cima e um pouco de lado. */
  inicial: "0deg 55deg auto",
  /** Até quase de cima. */
  minima: "auto 15deg auto",
  /** Para antes do horizonte: ninguém vê o prato por baixo. */
  maxima: "auto 80deg auto",
} as const;

/**
 * Atributos de realismo do palco.
 * DECISÃO: tone-mapping "neutral" (Khronos PBR Neutral) mantém a cor da comida próxima da
 * textura; sombra de contato suave apoia o prato na mesa; sem skybox (o fundo segue a marca).
 * field-of-view fica no padrão "auto" do model-viewer, que enquadra o prato inteiro.
 */
export const ATRIBUTOS_PALCO = {
  "environment-image": AMBIENTE_PALCO,
  "tone-mapping": "neutral",
  exposure: "1",
  "shadow-intensity": "1",
  "shadow-softness": "0.9",
  "camera-orbit": CAMERA_PALCO.inicial,
  "min-camera-orbit": CAMERA_PALCO.minima,
  "max-camera-orbit": CAMERA_PALCO.maxima,
} as const;

/**
 * Giro automático lento do prato no palco, até a pessoa tocar (volta a girar 4 s depois).
 * Só entra quando o sistema não pede menos movimento (ver useMenosMovimento).
 */
export const GIRO_AUTOMATICO = {
  "auto-rotate": true,
  "auto-rotate-delay": "4000",
  "rotation-per-second": "18deg",
} as const;
