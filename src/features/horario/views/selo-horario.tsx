"use client";

// Selo do cardápio: "Aberto agora · fecha às 23:00" ou "Fechado · abre amanhã às 11:00".
import { Clock } from "lucide-react";

import { momentoNoBrasil, situacaoDoHorario, temAlgumTurno, textoDoHorario, type HorarioSemana } from "../models/horario";
import { useMinutoAtual } from "../view-models/use-minuto-atual";

type PropsSeloHorario = {
  /** Horário do restaurante; sem ele (ou sem nenhum dia aberto) o selo não aparece. */
  horarios?: HorarioSemana | null;
};

/**
 * Mostra se o restaurante está aberto agora (horário de Brasília).
 * DECISÃO: só aparece no navegador, depois da hidratação; o HTML pré-renderizado sai sem selo
 * para não congelar "Aberto"/"Fechado" no cache. Não é região viva: troca no máximo 2 vezes por dia
 * e não deve interromper o leitor de tela.
 */
export function SeloHorario({ horarios }: PropsSeloHorario) {
  const agora = useMinutoAtual();
  if (!agora || !temAlgumTurno(horarios)) return null;
  const situacao = situacaoDoHorario(horarios, agora);
  const { titulo, detalhe } = textoDoHorario(situacao, momentoNoBrasil(agora).dia);
  return (
    <p data-testid="selo-horario" className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 pt-4 text-sm leading-5">
      <Clock aria-hidden="true" className="size-4 shrink-0 text-marca-texto-suave" />
      <span className={`inline-flex items-center gap-1.5 font-semibold text-marca-texto`}>
        <span aria-hidden="true" className={`size-2 rounded-full ${situacao.aberto ? "bg-marca-foco" : "bg-marca-texto-suave"}`} />
        {titulo}
      </span>
      {detalhe && <span className="text-marca-texto-suave">· {detalhe}</span>}
    </p>
  );
}
