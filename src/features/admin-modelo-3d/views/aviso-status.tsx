// Aviso com tom de status (sucesso, atenção, informação): ícone + título + texto,
// nas cores de status dos tokens (contraste ≥ 4,5:1), nunca só cor.
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import type { TomAviso } from "../models/texto-escala";

/** Props do aviso. */
type PropsAvisoStatus = {
  /** Tom do aviso. */
  tom: TomAviso;
  /** Frase curta em negrito. */
  titulo: string;
  /** Explicação abaixo do título. */
  children?: ReactNode;
  /** Papel ARIA: "status" anuncia mudanças ao leitor de tela. */
  role?: "status";
};

/** Cores e ícone de cada tom. */
const TONS = {
  sucesso: { cores: "bg-status-sucesso-fundo text-status-sucesso-texto", icone: "text-status-sucesso-icone", Icone: CircleCheck },
  atencao: { cores: "bg-status-atencao-fundo text-status-atencao-texto", icone: "text-status-atencao-icone", Icone: TriangleAlert },
  info: { cores: "bg-status-info-fundo text-status-info-texto", icone: "text-status-info-icone", Icone: Info },
} as const;

/** Mostra um aviso de status. */
export function AvisoStatus({ tom, titulo, children, role }: PropsAvisoStatus) {
  const { cores, icone, Icone } = TONS[tom];
  return (
    <div role={role} className={`movimento-aparecer flex gap-3 rounded-controle p-4 text-sm ${cores}`}>
      <Icone aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${icone}`} />
      <div className="grid gap-1">
        <p className="text-base font-semibold">{titulo}</p>
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
