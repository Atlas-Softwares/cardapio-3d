import { describe, expect, it } from "vitest";

import {
  abertoParaChamados, momentoNoBrasil, situacaoDoHorario, textoDoHorario, validarHorarios, type HorarioSemana,
} from "./horario";

/** Instante a partir da hora de Brasília (UTC−3). 2026-12-20 é um domingo. */
function brasilia(dataHora: string) {
  return new Date(`${dataHora}:00-03:00`);
}

/** Terça a domingo 11:00–23:00, sexta e sábado até 02:00, segunda fechado. */
const semana: HorarioSemana = [
  { abre: "11:00", fecha: "23:00" }, // domingo
  null, // segunda
  { abre: "11:00", fecha: "23:00" },
  { abre: "11:00", fecha: "23:00" },
  { abre: "11:00", fecha: "23:00" },
  { abre: "18:00", fecha: "02:00" }, // sexta
  { abre: "18:00", fecha: "02:00" }, // sábado
];

describe("momentoNoBrasil", () => {
  it("usa o horário de Brasília, não o UTC", () => {
    expect(momentoNoBrasil(new Date("2026-12-21T02:30:00Z"))).toEqual({ dia: 0, minutos: 23 * 60 + 30 });
  });
});

describe("validarHorarios", () => {
  it("aceita null (sem horário) e os 7 dias com turnos ou null", () => {
    expect(validarHorarios(null)).toBeNull();
    expect(validarHorarios(undefined)).toBeNull();
    expect(validarHorarios(semana)).toEqual(semana);
  });

  it.each([
    ["menos de 7 dias", semana.slice(0, 6)],
    ["hora fora do formato", [...semana.slice(0, 6), { abre: "8:00", fecha: "22:00" }]],
    ["hora impossível", [...semana.slice(0, 6), { abre: "24:00", fecha: "22:00" }]],
    ["campo a mais", [...semana.slice(0, 6), { abre: "08:00", fecha: "22:00", extra: 1 }]],
    ["texto no lugar do turno", [...semana.slice(0, 6), "08:00-22:00"]],
    ["lista no lugar do turno", [...semana.slice(0, 6), ["08:00", "22:00"]]],
    ["objeto no lugar da semana", { domingo: null }],
  ])("recusa %s", (_caso, entrada) => {
    expect(() => validarHorarios(entrada)).toThrow(/^Horário inválido/);
  });
});

describe("situacaoDoHorario", () => {
  it("aberto no meio do turno, com a hora de fechar", () => {
    expect(situacaoDoHorario(semana, brasilia("2026-12-22T15:00"))).toEqual({ aberto: true, vinteQuatroHoras: false, fechaAs: "23:00" });
  });

  it("fecha exatamente na hora de fechar e abre exatamente na de abrir", () => {
    expect(situacaoDoHorario(semana, brasilia("2026-12-22T23:00")).aberto).toBe(false);
    expect(situacaoDoHorario(semana, brasilia("2026-12-22T11:00")).aberto).toBe(true);
  });

  it("antes de abrir: abre hoje", () => {
    expect(situacaoDoHorario(semana, brasilia("2026-12-22T09:00"))).toEqual({ aberto: false, abreAs: "11:00", abreEm: 0 });
  });

  it("turno que atravessa a meia-noite continua aberto na madrugada seguinte", () => {
    // Sábado 01:30 ainda é o turno de sexta.
    expect(situacaoDoHorario(semana, brasilia("2026-12-26T01:30"))).toEqual({ aberto: true, vinteQuatroHoras: false, fechaAs: "02:00" });
    expect(situacaoDoHorario(semana, brasilia("2026-12-26T02:00"))).toEqual({ aberto: false, abreAs: "18:00", abreEm: 0 });
  });

  it("dia fechado pula para o próximo dia aberto", () => {
    // Domingo 23:30 → segunda fechada → abre terça.
    expect(situacaoDoHorario(semana, brasilia("2026-12-20T23:30"))).toEqual({ aberto: false, abreAs: "11:00", abreEm: 2 });
  });

  it("abre = fecha vale 24 horas", () => {
    const sempre: HorarioSemana = Array(7).fill({ abre: "00:00", fecha: "00:00" });
    expect(situacaoDoHorario(sempre, brasilia("2026-12-22T03:00"))).toEqual({ aberto: true, vinteQuatroHoras: true });
  });

  it("todos os dias fechados: só 'Fechado', sem próxima abertura", () => {
    expect(situacaoDoHorario(Array(7).fill(null), brasilia("2026-12-22T12:00"))).toEqual({ aberto: false });
  });
});

describe("abertoParaChamados", () => {
  it("sem horário (ou sem nenhum dia aberto) não desliga o garçom", () => {
    expect(abertoParaChamados(null, brasilia("2026-12-21T12:00"))).toBe(true);
    expect(abertoParaChamados(Array(7).fill(null), brasilia("2026-12-21T12:00"))).toBe(true);
  });

  it("com horário, só aceita aberto", () => {
    expect(abertoParaChamados(semana, brasilia("2026-12-22T12:00"))).toBe(true);
    expect(abertoParaChamados(semana, brasilia("2026-12-21T12:00"))).toBe(false);
  });
});

describe("textoDoHorario", () => {
  it("monta os textos do selo", () => {
    expect(textoDoHorario({ aberto: true, vinteQuatroHoras: false, fechaAs: "23:00" }, 2)).toEqual({ titulo: "Aberto agora", detalhe: "fecha às 23:00" });
    expect(textoDoHorario({ aberto: true, vinteQuatroHoras: true }, 2)).toEqual({ titulo: "Aberto agora", detalhe: "24 horas" });
    expect(textoDoHorario({ aberto: false, abreAs: "11:00", abreEm: 0 }, 2)).toEqual({ titulo: "Fechado", detalhe: "abre hoje às 11:00" });
    expect(textoDoHorario({ aberto: false, abreAs: "11:00", abreEm: 1 }, 2)).toEqual({ titulo: "Fechado", detalhe: "abre amanhã às 11:00" });
    expect(textoDoHorario({ aberto: false, abreAs: "11:00", abreEm: 2 }, 0)).toEqual({ titulo: "Fechado", detalhe: "abre terça às 11:00" });
    expect(textoDoHorario({ aberto: false }, 0)).toEqual({ titulo: "Fechado" });
  });
});
