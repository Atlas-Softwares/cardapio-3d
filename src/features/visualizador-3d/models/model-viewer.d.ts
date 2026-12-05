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
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      /** Visualizador web 3D e AR. */
      "model-viewer": PropsModelViewer;
    }
  }
}
