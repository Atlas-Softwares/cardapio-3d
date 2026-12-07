import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { ModelViewerElement } from "@google/model-viewer";

/** Props usadas para configurar o elemento nativo no React 19. */
type PropsModelViewer = DetailedHTMLProps<HTMLAttributes<ModelViewerElement>, ModelViewerElement> & {
  /** Descreve o modelo 3D. */
  alt: string;
  /** Imagem exibida enquanto o GLB carrega. */
  poster: string;
  /** Carrega assim que o usuário solicita o 3D. */
  loading: "eager";
  /** Revela o modelo após o carregamento. */
  reveal: "auto";
  /** Habilita a navegação interativa no modelo. */
  "camera-controls": boolean;
  /** Preserva a rolagem vertical da página. */
  "touch-action": "pan-y";
  /** Habilita a detecção e a ativação nativa de AR. */
  ar?: boolean;
  /** Ordem de preferência dos visualizadores de AR. */
  "ar-modes"?: "webxr scene-viewer quick-look";
  /** Trava o redimensionamento em AR. */
  "ar-scale"?: "fixed";
  /** Posiciona o modelo sobre uma superfície horizontal. */
  "ar-placement"?: "floor";
  /** Arquivo opcional para o Quick Look. */
  "ios-src"?: string;
  /** Gira o modelo sozinho até a pessoa tocar (só sem preferência por menos movimento). */
  "auto-rotate"?: boolean;
  /** Espera antes de voltar a girar depois de um toque, em ms. */
  "auto-rotate-delay"?: string;
  /** Velocidade do giro automático (ex.: "18deg"). */
  "rotation-per-second"?: string;
  /** Estima a luz do ambiente real no WebXR. */
  "xr-environment"?: boolean;
  /** Mapa de iluminação: "neutral", "legacy" ou URL de HDR/imagem equirretangular. */
  "environment-image"?: string;
  /** Curva de tons (ex.: "neutral", Khronos PBR Neutral). */
  "tone-mapping"?: "auto" | "aces" | "agx" | "commerce" | "neutral" | "reinhard" | "cineon" | "linear" | "none";
  /** Exposição da cena. */
  exposure?: string;
  /** Força da sombra de contato (0 a 1). */
  "shadow-intensity"?: string;
  /** Suavidade da sombra (0 a 1). */
  "shadow-softness"?: string;
  /** Posição inicial da câmera (theta phi raio). */
  "camera-orbit"?: string;
  /** Limite mínimo da órbita. */
  "min-camera-orbit"?: string;
  /** Limite máximo da órbita. */
  "max-camera-orbit"?: string;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Visualizador web 3D e AR. */
      "model-viewer": PropsModelViewer;
    }
  }
}
