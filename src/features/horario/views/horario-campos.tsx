"use client";

// Campos do horário de funcionamento no painel (Aparência): liga/desliga o horário e, por dia,
// "Aberto" com as horas de abrir e fechar.
import { useId } from "react";

import { classesPainel } from "@/features/admin/views/classes-painel";

import { NOMES_DIAS_PAINEL, type HorarioSemana, type Turno } from "../models/horario";

/** Turno sugerido ao abrir um dia ou ligar o horário. */
export const TURNO_PADRAO: Turno = { abre: "11:00", fecha: "23:00" };

type PropsHorarioCampos = {
  /** Horário atual; null ou ausente = não informado. */
  valor?: HorarioSemana | null;
  /** Recebe o horário novo (null desliga o selo e a restrição do garçom). */
  onChange: (horarios: HorarioSemana | null) => void;
};

/** Hora completa no formato do campo (o navegador manda "" enquanto a hora está pela metade). */
const horaValida = (hora: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);

/** Liga o horário e edita os turnos dos 7 dias. */
export function HorarioCampos({ valor, onChange }: PropsHorarioCampos) {
  const id = useId();
  const ligado = Boolean(valor);

  /** Troca o turno de um dia. */
  function mudarDia(dia: number, turno: Turno | null) {
    if (!valor) return;
    onChange(valor.map((atual, indice) => (indice === dia ? turno : atual)));
  }

  return (
    <fieldset aria-describedby={`${id}-ajuda`}>
      <legend className="mb-1 text-sm font-medium">Horário de funcionamento</legend>
      <label className="flex min-h-toque cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-5 accent-marca-primaria" checked={ligado}
          onChange={(evento) => onChange(evento.target.checked ? Array.from({ length: 7 }, () => ({ ...TURNO_PADRAO })) : null)} />
        Mostrar “Aberto agora” ou “Fechado” no cardápio
      </label>
      {valor && (
        <ul className="mt-2 grid gap-2">
          {valor.map((turno, dia) => {
            const nome = NOMES_DIAS_PAINEL[dia];
            return (
              <li key={nome} className="grid grid-cols-[minmax(6.5rem,auto)_1fr] items-center gap-x-3 gap-y-1 min-[38rem]:grid-cols-[8rem_auto_1fr]">
                <label className="flex min-h-toque cursor-pointer items-center gap-2">
                  <input type="checkbox" className="size-5 accent-marca-primaria" checked={Boolean(turno)}
                    onChange={(evento) => mudarDia(dia, evento.target.checked ? { ...TURNO_PADRAO } : null)} />
                  {nome}
                </label>
                {turno ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`${id}-${dia}-abre`}>{nome}: abre às</label>
                    <input id={`${id}-${dia}-abre`} type="time" className={`${classesPainel.campo} w-auto!`} value={turno.abre}
                      aria-invalid={!horaValida(turno.abre) || undefined}
                      onChange={(evento) => mudarDia(dia, { ...turno, abre: evento.target.value })} />
                    <span aria-hidden="true">às</span>
                    <label className="sr-only" htmlFor={`${id}-${dia}-fecha`}>{nome}: fecha às</label>
                    <input id={`${id}-${dia}-fecha`} type="time" className={`${classesPainel.campo} w-auto!`} value={turno.fecha}
                      aria-invalid={!horaValida(turno.fecha) || undefined}
                      onChange={(evento) => mudarDia(dia, { ...turno, fecha: evento.target.value })} />
                  </div>
                ) : (
                  <span className="text-sm text-marca-texto-suave">Fechado</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p id={`${id}-ajuda`} className={classesPainel.mensagem}>
        {ligado
          ? "Horário de Brasília. Fecha depois da meia-noite? Use, por exemplo, 18:00 às 02:00. Mesma hora para abrir e fechar = 24 horas. Fora do horário, o botão “Chamar garçom” some do cardápio."
          : "Opcional. Sem horário, o cardápio não mostra se está aberto e o garçom segue as configurações das mesas."}
      </p>
    </fieldset>
  );
}
