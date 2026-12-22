import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import type { HorarioSemana } from "../models/horario";
import { HorarioCampos } from "./horario-campos";

/** Guarda o valor como o formulário da Aparência faz e o expõe para conferir. */
function Formulario({ inicial = null }: { inicial?: HorarioSemana | null }) {
  const [valor, setValor] = useState<HorarioSemana | null>(inicial);
  return <>
    <HorarioCampos valor={valor} onChange={setValor} />
    <output data-testid="valor">{JSON.stringify(valor)}</output>
  </>;
}

/** Valor atual do formulário. */
const valor = () => JSON.parse(screen.getByTestId("valor").textContent ?? "null") as HorarioSemana | null;

describe("HorarioCampos", () => {
  it("começa desligado; ligar sugere 11:00–23:00 nos 7 dias e desligar volta a null", async () => {
    render(<Formulario />);
    expect(screen.queryByLabelText("Segunda")).not.toBeInTheDocument();
    const ligar = screen.getByRole("checkbox", { name: /Mostrar “Aberto agora”/ });

    await userEvent.click(ligar);
    expect(valor()).toEqual(Array(7).fill({ abre: "11:00", fecha: "23:00" }));
    expect(screen.getByLabelText("Segunda: abre às")).toHaveValue("11:00");

    await userEvent.click(ligar);
    expect(valor()).toBeNull();
  });

  it("fecha um dia e troca a hora de outro", async () => {
    render(<Formulario inicial={Array(7).fill({ abre: "11:00", fecha: "23:00" })} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Segunda" }));
    expect(valor()?.[1]).toBeNull();
    expect(screen.queryByLabelText("Segunda: abre às")).not.toBeInTheDocument();

    const fechaSexta = screen.getByLabelText("Sexta: fecha às");
    await userEvent.clear(fechaSexta);
    await userEvent.type(fechaSexta, "02:00");
    expect(valor()?.[5]).toEqual({ abre: "11:00", fecha: "02:00" });
  });
});
