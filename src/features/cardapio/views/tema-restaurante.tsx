// Aplica a identidade do restaurante (variáveis --marca-*) a tudo que estiver dentro.
import type { CSSProperties, ReactNode } from "react";

/** Props do contêiner de tema. */
type TemaRestauranteProps = {
  /** Variáveis CSS do tema (ver estiloDoTema). */
  estilo: CSSProperties;
  /** Conteúdo que herda as cores da marca. */
  children: ReactNode;
};

/** Contêiner que sobrescreve as cores padrão de globals.css pelas do restaurante. */
export function TemaRestaurante({ estilo, children }: TemaRestauranteProps) {
  return (
    <div data-testid="tema-restaurante" style={estilo} className="min-h-dvh bg-marca-fundo text-marca-texto">
      {children}
    </div>
  );
}
