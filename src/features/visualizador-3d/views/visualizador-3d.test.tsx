import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { modelosDemonstrativos } from "../services/modelos-demonstrativos";
import { Visualizador3D } from "./visualizador-3d";

vi.mock("@google/model-viewer", () => ({}));

const { modelo, nome } = modelosDemonstrativos[0];

/** Monta a view e aguarda o src ser aplicado ao elemento falso. */
async function montarVisualizador(arHabilitado = true) {
  const { container } = render(<Visualizador3D modelo={{ ...modelo, arHabilitado }} nome={nome} />);
  expect(screen.getByRole("img", { name: nome })).toHaveAttribute("src", modelo.posterUrl);
  expect(container.querySelector("model-viewer")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ver em 3D" }));
  const elemento = container.querySelector("model-viewer")!;
  expect(screen.getByRole("progressbar")).toHaveValue(0);
  expect(elemento).toHaveAttribute("poster", modelo.posterUrl);
  await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));
  return { container, elemento };
}

it("mostra a capa e depois oferece AR com suporte e escala fixa", async () => {
  const { elemento } = await montarVisualizador();
  const activateAR = vi.fn().mockRejectedValue(new Error("Quick Look"));
  Object.defineProperties(elemento, {
    canActivateAR: { value: true },
    activateAR: { value: activateAR },
  });
  expect(screen.queryByRole("button", { name: "Ver na minha mesa" })).toBeNull();
  fireEvent.load(elemento);
  expect(elemento).toHaveAttribute("ar-scale", "fixed");
  expect(elemento).toHaveAttribute("camera-controls");
  const botao = screen.getByRole("button", { name: "Ver na minha mesa" });
  expect(botao).toHaveAttribute("slot", "ar-button");
  fireEvent.click(botao);
  expect(activateAR).toHaveBeenCalledOnce();
  expect(await screen.findByRole("status")).toHaveTextContent("Não foi possível abrir");
  expect(elemento).toBeInTheDocument();
});

it("mantém o modelo 3D e explica a falta de suporte para AR", async () => {
  const { elemento } = await montarVisualizador();
  fireEvent.load(elemento);
  expect(screen.getByRole("status")).toHaveTextContent("indisponível neste aparelho");
  expect(screen.queryByRole("button", { name: "Ver na minha mesa" })).toBeNull();
  expect(elemento).toBeInTheDocument();

  Object.defineProperty(elemento, "canActivateAR", { value: true });
  expect(await screen.findByRole("button", { name: "Ver na minha mesa" })).toBeVisible();
});

it("não oferece AR se o cadastro a desabilitar", async () => {
  const { elemento } = await montarVisualizador(false);
  Object.defineProperty(elemento, "canActivateAR", { value: true });
  fireEvent.load(elemento);
  expect(elemento).not.toHaveAttribute("ar");
  expect(screen.queryByRole("button", { name: "Ver na minha mesa" })).toBeNull();
});

it("cria outro visualizador para repetir a carga depois de um erro", async () => {
  const { container, elemento } = await montarVisualizador();
  act(() => { elemento.dispatchEvent(new Event("error")); });
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar");
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  const novaTentativa = container.querySelector("model-viewer");
  expect(novaTentativa).not.toBe(elemento);
  await waitFor(() => expect(novaTentativa).toHaveAttribute(
    "src", expect.stringMatching(/\.glb#tentativa-3d=\d+$/),
  ));
  expect(screen.getByRole("progressbar")).toHaveValue(0);
});

it("botão 'Ver em 3D' tem alvo de toque de 44 px (min-h-11)", () => {
  render(<Visualizador3D modelo={modelo} nome={nome} />);
  expect(screen.getByRole("button", { name: "Ver em 3D" })).toHaveClass("min-h-11");
});
