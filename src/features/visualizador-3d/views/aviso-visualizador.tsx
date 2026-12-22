// Aviso dentro do visualizador (componente "Aviso" do Figma): ícone, título e texto,
// com as cores de status dos tokens (iguais em qualquer marca, contraste ≥ 4,5:1).
import { CircleAlert, Info } from "lucide-react";

/** Props do aviso. */
type AvisoVisualizadorProps = {
  /** "info": AR indisponível ou falhou (o 3D continua); "erro": o 3D não carregou. */
  tipo: "info" | "erro";
  /** Frase curta em negrito. */
  titulo: string;
  /** Explicação do que o cliente pode fazer. */
  texto: string;
  /** Id opcional, para outro elemento apontar para o aviso (aria-describedby). */
  id?: string;
};

/** Classes de cada tipo, só com tokens de status. */
const CLASSES = {
  info: { caixa: "bg-status-info-fundo text-status-info-texto", icone: "text-status-info-icone" },
  erro: { caixa: "bg-status-erro-fundo text-status-erro-texto", icone: "text-status-erro-icone" },
} as const;

/**
 * Aviso com o papel certo para leitores de tela: "alert" para erro (interrompe)
 * e "status" para informação (educado, espera a leitura atual terminar).
 */
export function AvisoVisualizador({ tipo, titulo, texto, id }: AvisoVisualizadorProps) {
  const Icone = tipo === "erro" ? CircleAlert : Info;
  return (
    <div id={id} role={tipo === "erro" ? "alert" : "status"} className={`movimento-aparecer flex gap-3 rounded-cartao p-4 ${CLASSES[tipo].caixa}`}>
      <Icone aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${CLASSES[tipo].icone}`} />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{titulo}</p>
        <p className="text-sm leading-5">{texto}</p>
      </div>
    </div>
  );
}
