import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { IdiomaExtra, Traducoes } from "../models/idiomas";
import { CamposTraducao } from "./campos-traducao";

const classes = { rotulo: "rotulo", campo: "campo", mensagem: "mensagem" };

/** Formulário de teste que guarda as traduções no estado e avisa cada mudança. */
function Formulario({ habilitados, inicial = {}, aoMudar, comDescricao = true }: {
  /** Idiomas ligados. */ habilitados: IdiomaExtra[];
  /** Traduções já gravadas. */ inicial?: Traducoes;
  /** Recebe cada versão das traduções. */ aoMudar?: (traducoes: Traducoes) => void;
  /** Produto (com descrição) ou categoria. */ comDescricao?: boolean;
}) {
  const [valor, setValor] = useState(inicial);
  return <CamposTraducao habilitados={habilitados} valor={valor} prefixo="teste" limiteNome={100}
    limiteDescricao={comDescricao ? 1000 : undefined} classes={classes}
    onChange={(novo) => { setValor(novo); aoMudar?.(novo); }} />;
}

describe("CamposTraducao", () => {
  it("sem idioma ligado, não mostra nada", () => {
    const { container } = render(<Formulario habilitados={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("um grupo opcional por idioma ligado, com ajuda e lang nos campos", () => {
    render(<Formulario habilitados={["en", "es"]} inicial={{ es: { nome: "Jugo" } }} />);
    expect(screen.getByRole("group", { name: "Inglês (opcional)" })).toHaveAccessibleDescription("Sem tradução, o cardápio mostra o texto em português.");
    expect(screen.getByRole("textbox", { name: "Nome em espanhol" })).toHaveValue("Jugo");
    expect(screen.getByRole("textbox", { name: "Nome em inglês" })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("textbox", { name: "Descrição em inglês" })).toHaveAttribute("maxLength", "1000");
  });

  it("categoria não tem campo de descrição", () => {
    render(<Formulario habilitados={["en"]} comDescricao={false} />);
    expect(screen.queryByRole("textbox", { name: "Descrição em inglês" })).not.toBeInTheDocument();
  });

  it("digitar atualiza só o campo do idioma, preservando os outros (inclusive de idioma desligado)", () => {
    const aoMudar = vi.fn();
    render(<Formulario habilitados={["en"]} inicial={{ es: { nome: "Jugo" } }} aoMudar={aoMudar} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Nome em inglês" }), { target: { value: "Juice" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Descrição em inglês" }), { target: { value: "Fresh" } });
    expect(aoMudar).toHaveBeenLastCalledWith({ es: { nome: "Jugo" }, en: { nome: "Juice", descricao: "Fresh" } });
  });
});
