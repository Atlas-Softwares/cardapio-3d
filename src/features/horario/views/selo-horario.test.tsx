import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HorarioSemana } from "../models/horario";
import { SeloHorario } from "./selo-horario";

/** Domingo a sábado 11:00–23:00. */
const todoDia: HorarioSemana = Array(7).fill({ abre: "11:00", fecha: "23:00" });

beforeEach(() => vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] }));
afterEach(() => vi.useRealTimers());

describe("SeloHorario", () => {
  it("aberto: mostra a hora de fechar (horário de Brasília)", () => {
    vi.setSystemTime(new Date("2026-12-22T15:00:00-03:00"));
    render(<SeloHorario horarios={todoDia} />);
    expect(screen.getByTestId("selo-horario")).toHaveTextContent("Aberto agora· fecha às 23:00");
  });

  it("vira sozinho para Fechado quando passa da hora, sem recarregar", () => {
    vi.setSystemTime(new Date("2026-12-22T22:59:00-03:00"));
    render(<SeloHorario horarios={todoDia} />);
    expect(screen.getByTestId("selo-horario")).toHaveTextContent("Aberto agora");
    act(() => {
      vi.setSystemTime(new Date("2026-12-22T23:00:10-03:00"));
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId("selo-horario")).toHaveTextContent("Fechado· abre amanhã às 11:00");
  });

  it("sem horário ou sem nenhum dia aberto, não aparece", () => {
    const { rerender } = render(<SeloHorario horarios={null} />);
    expect(screen.queryByTestId("selo-horario")).not.toBeInTheDocument();
    rerender(<SeloHorario horarios={Array(7).fill(null)} />);
    expect(screen.queryByTestId("selo-horario")).not.toBeInTheDocument();
  });
});
