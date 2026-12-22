import { AMBIENTE_PALCO } from "../models/palco";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHAVE_COMO_FUNCIONA_AR } from "../models/como-funciona-ar";
import { modelosDemonstrativos } from "../services/modelos-demonstrativos";
import { DURACAO_DICA_GESTO_MS } from "../view-models/use-dica-gesto";
import { Visualizador3D } from "./visualizador-3d";

vi.mock("@google/model-viewer", () => ({}));

const { modelo, nome } = modelosDemonstrativos[0];

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

/** Botão "Ver na minha mesa" (ou null). */
const botaoMesa = () => screen.queryByRole("button", { name: /Ver na minha mesa/ });

/** Palco do 3D (grupo focável que recebe o foco quando o botão tocado some). */
const palco = () => screen.getByRole("group", { name: `${nome} em 3D` });

/** Monta a view, toca em "Girar em 3D" e aguarda o src ser aplicado ao elemento falso. */
async function montarVisualizador(arHabilitado = true, props: { barraFixa?: boolean } = {}) {
  const { container } = render(<Visualizador3D modelo={{ ...modelo, arHabilitado }} nome={nome} {...props} />);
  expect(screen.getByRole("img", { name: nome })).toHaveAttribute("src", modelo.posterUrl);
  expect(container.querySelector("model-viewer")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
  const elemento = container.querySelector("model-viewer")!;
  expect(screen.getByRole("progressbar", { name: "Preparando o prato em 3D" })).toHaveValue(0);
  expect(screen.getByText("Preparando o prato em 3D… 0%", { selector: "span" })).toBeInTheDocument();
  expect(elemento).toHaveAttribute("poster", modelo.posterUrl);
  await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));
  return { container, elemento };
}

/** Faz o elemento falso aceitar AR e devolve o espião de activateAR. */
function permitirAr(elemento: Element, activateAR = vi.fn().mockResolvedValue(undefined)) {
  Object.defineProperties(elemento, { canActivateAR: { value: true }, activateAR: { value: activateAR } });
  return activateAR;
}

describe("Visualizador3D", () => {
  it("começa pela capa com 'Girar em 3D' (alvo de 44 px) e 'Ver na minha mesa'", () => {
    render(<Visualizador3D modelo={modelo} nome={nome} />);
    expect(screen.getByRole("button", { name: "Girar em 3D" })).toHaveClass("min-h-toque");
    expect(botaoMesa()).toHaveClass("min-h-toque-principal");
    expect(screen.getByText("Abre a câmera e mostra o prato no tamanho real")).toBeInTheDocument();
  });

  it("antecipa o GLB público só após intenção no botão, sem montar o visualizador", () => {
    vi.useFakeTimers();
    const { container } = render(<Visualizador3D modelo={modelo} nome={nome} barraFixa />);
    const girar = screen.getByRole("button", { name: "Girar em 3D" });
    /** Encontra o preload do modelo disparado pelo botão. */
    const preloadGlb = () => document.head.querySelector(`link[rel="preload"][as="fetch"][href="${modelo.glbUrl}"]`);
    expect(preloadGlb()).toBeNull();
    fireEvent.pointerEnter(girar);
    fireEvent.pointerLeave(girar);
    act(() => vi.advanceTimersByTime(180));
    expect(preloadGlb()).toBeNull();
    fireEvent.pointerEnter(girar);
    act(() => vi.advanceTimersByTime(180));
    expect(preloadGlb()).toHaveAttribute("crossorigin", "");
    expect(container.querySelector("model-viewer")).toBeNull();
    preloadGlb()?.remove();
  });

  it("usa a descrição da capa como texto alternativo quando informada", () => {
    render(<Visualizador3D modelo={modelo} nome={nome} descricaoCapa="Foto do abacate" />);
    expect(screen.getByRole("img", { name: "Foto do abacate" })).toBeInTheDocument();
  });

  it("depois de carregar, mantém a escala fixa e abre o AR no toque (folha já vista)", async () => {
    localStorage.setItem(CHAVE_COMO_FUNCIONA_AR, "1");
    const { elemento } = await montarVisualizador();
    // Enquanto baixa, o mesmo botão avisa que está preparando e não aceita toque.
    expect(screen.getByRole("button", { name: "Preparando o prato…" })).toBeDisabled();
    const activateAR = permitirAr(elemento);
    fireEvent.load(elemento);
    expect(elemento).toHaveAttribute("ar-scale", "fixed");
    expect(elemento).toHaveAttribute("xr-environment");
    expect(elemento).toHaveAttribute("camera-controls");
    // Palco realista: luz embutida, cor fiel, sombra de contato e câmera de quem está sentado.
    expect(elemento).toHaveAttribute("environment-image", AMBIENTE_PALCO);
    expect(elemento).toHaveAttribute("tone-mapping", "neutral");
    expect(elemento).toHaveAttribute("exposure", "1");
    expect(elemento).toHaveAttribute("shadow-intensity", "1");
    expect(elemento).toHaveAttribute("shadow-softness", "0.9");
    expect(elemento).toHaveAttribute("camera-orbit", "0deg 55deg auto");
    expect(elemento).toHaveAttribute("min-camera-orbit", "auto 15deg auto");
    expect(elemento).toHaveAttribute("max-camera-orbit", "auto 80deg auto");
    expect(elemento).not.toHaveAttribute("skybox-image");
    expect(elemento.querySelector('[slot="ar-button"]')).toHaveAttribute("hidden");
    fireEvent.click(botaoMesa()!);
    expect(activateAR).toHaveBeenCalledOnce();
  });

  it("na primeira vez mostra a folha 'Como funciona' e só abre a câmera por ela", async () => {
    const { elemento } = await montarVisualizador();
    const activateAR = permitirAr(elemento);
    fireEvent.load(elemento);
    expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument();
    fireEvent.click(botaoMesa()!);
    expect(activateAR).not.toHaveBeenCalled();

    const folha = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Ver o prato na sua mesa" });
    expect(folha).toHaveClass("movimento-dialogo", "movimento-folha");
    expect(folha.open).toBe(true);
    expect(folha).toHaveFocus();
    expect(within(folha).getByText("1. Permita a câmera")).toBeInTheDocument();
    expect(within(folha).getByText("Mova o celular devagar até aparecer a marcação.")).toBeInTheDocument();
    expect(within(folha).getByText("3. Toque para colocar o prato")).toBeInTheDocument();

    fireEvent.click(within(folha).getByRole("button", { name: "Abrir a câmera" }));
    expect(activateAR).toHaveBeenCalledOnce();
    expect(folha.open).toBe(false);
    expect(localStorage.getItem(CHAVE_COMO_FUNCIONA_AR)).toBe("1");
  });

  it("'Agora não' fecha a folha, devolve o foco e não a marca como vista", async () => {
    const { elemento } = await montarVisualizador();
    permitirAr(elemento);
    fireEvent.load(elemento);
    fireEvent.click(botaoMesa()!);
    const folha = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Ver o prato na sua mesa" });
    fireEvent.click(within(folha).getByRole("button", { name: "Agora não" }));
    expect(folha.open).toBe(false);
    expect(botaoMesa()).toHaveFocus();
    expect(localStorage.getItem(CHAVE_COMO_FUNCIONA_AR)).toBeNull();
  });

  it.each(["fundo", "Escape", "cancel"] as const)("fecha a folha por %s sem ativar a câmera", async (forma) => {
    const { elemento } = await montarVisualizador();
    const ativar = permitirAr(elemento);
    fireEvent.load(elemento);
    fireEvent.click(botaoMesa()!);
    const folha = screen.getByRole("dialog", { name: "Ver o prato na sua mesa" }) as HTMLDialogElement;
    fireEvent.click(within(folha).getByText("1. Permita a câmera"));
    fireEvent.keyDown(folha, { key: "Enter" });
    expect(folha.open).toBe(true);

    if (forma === "fundo") fireEvent.click(folha);
    else if (forma === "Escape") fireEvent.keyDown(folha, { key: forma });
    else fireEvent(folha, new Event("cancel", { cancelable: true }));
    expect(folha.open).toBe(false);
    expect(botaoMesa()).toHaveFocus();
    expect(ativar).not.toHaveBeenCalled();
    expect(localStorage.getItem(CHAVE_COMO_FUNCIONA_AR)).toBeNull();
  });

  it("tocar em 'Ver na minha mesa' na capa começa a carga e a folha espera o 3D", async () => {
    const { container } = render(<Visualizador3D modelo={modelo} nome={nome} />);
    fireEvent.click(botaoMesa()!);
    const elemento = container.querySelector("model-viewer")!;
    expect(elemento).toBeInTheDocument();
    const folha = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Ver o prato na sua mesa" });
    expect(folha.open).toBe(true);
    expect(within(folha).getByRole("button", { name: /Preparando o prato em 3D… 0%/ })).toBeDisabled();
    await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));
    permitirAr(elemento);
    fireEvent.load(elemento);
    expect(within(folha).getByRole("button", { name: "Abrir a câmera" })).toBeEnabled();
  });

  it("sem AR no aparelho: o botão some, o 3D continua e aparece o aviso", async () => {
    const { elemento } = await montarVisualizador();
    fireEvent.load(elemento);
    expect(screen.getByRole("status")).toHaveTextContent("Este aparelho não abre a câmera em 3D");
    expect(screen.getByRole("status")).toHaveTextContent("gire o prato aqui com o dedo");
    expect(botaoMesa()).toBeNull();
    expect(elemento).toBeInTheDocument();

    // Suporte que chega tarde (até 5 s depois): o botão volta.
    Object.defineProperty(elemento, "canActivateAR", { value: true });
    expect(await screen.findByRole("button", { name: /Ver na minha mesa/ })).toBeVisible();
  });

  it("se a câmera não abrir, explica e mantém o 3D", async () => {
    localStorage.setItem(CHAVE_COMO_FUNCIONA_AR, "1");
    const { elemento } = await montarVisualizador();
    permitirAr(elemento, vi.fn().mockRejectedValue(new Error("Quick Look")));
    fireEvent.load(elemento);
    fireEvent.click(botaoMesa()!);
    expect(await screen.findByRole("status")).toHaveTextContent("Não foi possível abrir a câmera");
    expect(botaoMesa()).toBeNull();
    expect(elemento).toBeInTheDocument();
  });

  it("não oferece AR se o cadastro a desabilitar", async () => {
    const { elemento } = await montarVisualizador(false);
    Object.defineProperty(elemento, "canActivateAR", { value: true });
    fireEvent.load(elemento);
    expect(elemento).not.toHaveAttribute("ar");
    expect(botaoMesa()).toBeNull();
    expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();
  });

  it("erro na carga: aviso, 'Tentar de novo' com 52 px e um visualizador novo", async () => {
    const { container, elemento } = await montarVisualizador();
    act(() => {
      elemento.dispatchEvent(new Event("error"));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar o 3D");
    expect(screen.getByRole("alert")).toHaveTextContent("A foto e as medidas continuam aqui.");
    expect(screen.getByRole("img", { name: nome })).toBeInTheDocument();
    expect(botaoMesa()).toBeNull();
    const tentar = screen.getByRole("button", { name: "Tentar de novo" });
    expect(tentar).toHaveClass("min-h-toque-principal");
    fireEvent.click(tentar);
    const novaTentativa = container.querySelector("model-viewer");
    expect(novaTentativa).not.toBe(elemento);
    await waitFor(() =>
      expect(novaTentativa).toHaveAttribute("src", expect.stringMatching(/\.glb#tentativa-3d=\d+$/)),
    );
    expect(screen.getByRole("progressbar")).toHaveValue(0);
    // "Tentar de novo" também some: o foco vai para o palco (achado A3).
    expect(palco()).toHaveFocus();
  });

  it("sem internet: diz que o 3D volta sozinho e refaz a carga quando a conexão volta", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    try {
      const { container, elemento } = await montarVisualizador();
      act(() => {
        elemento.dispatchEvent(new Event("error"));
      });
      expect(screen.getByRole("alert")).toHaveTextContent("Você está sem internet");
      expect(screen.getByRole("alert")).toHaveTextContent("O 3D carrega sozinho quando a conexão voltar.");
      const tentar = screen.getByRole("button", { name: "Tentar de novo" });
      tentar.focus();
      online.mockReturnValue(true);
      act(() => {
        window.dispatchEvent(new Event("online"));
      });
      const novaTentativa = container.querySelector("model-viewer");
      expect(novaTentativa).not.toBe(elemento);
      await waitFor(() => expect(novaTentativa).toHaveAttribute("src", expect.stringMatching(/tentativa-3d=\d+$/)));
      expect(screen.queryByRole("alert")).toBeNull();
      // O foco estava no botão que sumiu: vai ao palco.
      expect(palco()).toHaveFocus();
    } finally {
      online.mockRestore();
    }
  });

  it("sem internet e o foco em outro lugar: refaz a carga sem mover o foco", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    try {
      const { container, elemento } = await montarVisualizador();
      act(() => {
        elemento.dispatchEvent(new Event("error"));
      });
      (document.activeElement as HTMLElement | null)?.blur();
      act(() => {
        window.dispatchEvent(new Event("online"));
      });
      expect(container.querySelector("model-viewer")).not.toBeNull();
      expect(palco()).not.toHaveFocus();
    } finally {
      online.mockRestore();
    }
  });

  it("carga parada por 30 s: avisa que a internet está lenta e oferece tentar de novo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { container } = await montarVisualizador();
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar o 3D");
    expect(screen.getByRole("alert")).toHaveTextContent("A internet está lenta e o 3D parou de carregar.");
    expect(container.querySelector("model-viewer")).toBeNull();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("'Girar em 3D' some ao tocar e o foco vai para o palco, não para o <body>", async () => {
    await montarVisualizador();
    expect(screen.queryByRole("button", { name: "Girar em 3D" })).toBeNull();
    expect(palco()).toHaveFocus();
    expect(palco()).toHaveAttribute("tabindex", "-1");
  });

  it("folha aberta e o aparelho sem AR: a folha fecha e o foco vai para o palco, descrito pelo aviso", async () => {
    const { container } = render(<Visualizador3D modelo={modelo} nome={nome} />);
    fireEvent.click(botaoMesa()!);
    const folha = await screen.findByRole<HTMLDialogElement>("dialog", { name: "Ver o prato na sua mesa" });
    expect(folha.open).toBe(true);
    const elemento = container.querySelector("model-viewer")!;
    await waitFor(() => expect(elemento).toHaveAttribute("src", modelo.glbUrl));

    fireEvent.load(elemento);
    expect(folha.open).toBe(false);
    expect(botaoMesa()).toBeNull();
    expect(palco()).toHaveFocus();
    const aviso = screen.getByRole("status");
    expect(palco()).toHaveAttribute("aria-describedby", aviso.id);
    expect(palco()).toHaveAccessibleDescription(/não abre a câmera em 3D/);
  });

  it("mostra a dica de gesto ao ficar pronto e a esconde no primeiro toque", async () => {
    const { container, elemento } = await montarVisualizador();
    fireEvent.load(elemento);
    expect(screen.getByText("Arraste para girar · pince para aproximar")).toBeInTheDocument();
    fireEvent.pointerDown(container.querySelector("model-viewer")!);
    expect(screen.queryByText("Arraste para girar · pince para aproximar")).toBeNull();
  });

  it("a dica de gesto some sozinha depois de 4 s", async () => {
    const { elemento } = await montarVisualizador();
    vi.useFakeTimers();
    fireEvent.load(elemento);
    expect(screen.getByText("Arraste para girar · pince para aproximar")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(DURACAO_DICA_GESTO_MS);
    });
    expect(screen.queryByText("Arraste para girar · pince para aproximar")).toBeNull();
  });

  it("com barraFixa, 'Ver na minha mesa' fica numa barra fixa na base da tela", () => {
    render(<Visualizador3D modelo={modelo} nome={nome} barraFixa />);
    expect(botaoMesa()!.closest(".fixed")).toHaveClass("bottom-0");
  });
});
