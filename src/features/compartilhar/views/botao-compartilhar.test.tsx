import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DadosCompartilhamento } from "../models/compartilhamento";
import { DURACAO_AVISO_MS } from "../view-models/use-compartilhar";
import { BotaoCompartilhar } from "./botao-compartilhar";

/** Dados de um prato sem domínio configurado (usa a origem da página). */
const dados: DadosCompartilhamento = {
  titulo: "Pudim — Bistrô",
  texto: "Pudim por R$ 12,00 no cardápio de Bistrô.",
  caminho: "/bistro/pudim",
};

/** Troca `navigator.share` e `navigator.clipboard` só neste teste. */
function simularNavegador({ share, writeText }: { share?: unknown; writeText?: unknown }) {
  Object.defineProperty(navigator, "share", { value: share, configurable: true, writable: true });
  Object.defineProperty(navigator, "clipboard", { value: writeText ? { writeText } : undefined, configurable: true, writable: true });
}

/** Toca no botão e espera as promessas do clique terminarem. */
async function tocar() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Compartilhar" }));
  });
}

afterEach(() => {
  simularNavegador({});
  vi.useRealTimers();
});

describe("BotaoCompartilhar", () => {
  it("é um botão com ícone e texto e uma região de status vazia", () => {
    render(<BotaoCompartilhar dados={dados} />);
    const botao = screen.getByRole("button", { name: "Compartilhar" });
    expect(botao).toHaveAttribute("type", "button");
    expect(botao.className).toContain("min-h-toque");
    expect(botao.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("abre a folha do sistema com título, texto e URL completa", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    simularNavegador({ share, writeText });
    render(<BotaoCompartilhar dados={{ ...dados, url: "https://cardapio.com.br/bistro/pudim" }} />);
    await tocar();
    expect(share).toHaveBeenCalledWith({ title: dados.titulo, text: dados.texto, url: "https://cardapio.com.br/bistro/pudim" });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("cancelar a folha não copia nem mostra aviso", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelou", "AbortError"));
    const writeText = vi.fn();
    simularNavegador({ share, writeText });
    render(<BotaoCompartilhar dados={dados} />);
    await tocar();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("sem folha do sistema copia o link e anuncia \"Link copiado\", que some depois", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    simularNavegador({ writeText });
    render(<BotaoCompartilhar dados={dados} />);
    await tocar();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/bistro/pudim`);
    expect(screen.getByRole("status")).toHaveTextContent("Link copiado");
    act(() => vi.advanceTimersByTime(DURACAO_AVISO_MS));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("folha que falha por outro motivo cai na cópia", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("negado", "NotAllowedError"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    simularNavegador({ share, writeText });
    render(<BotaoCompartilhar dados={dados} />);
    await tocar();
    expect(writeText).toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Link copiado");
  });

  it("sem cópia possível mostra o endereço num campo rotulado, selecionado ao focar", async () => {
    simularNavegador({});
    render(<BotaoCompartilhar dados={{ ...dados, url: "https://cardapio.com.br/bistro/pudim" }} />);
    await tocar();
    expect(screen.getByRole("status")).toHaveTextContent("Não deu para copiar");
    const campo = screen.getByRole("textbox", { name: /Copie o endereço abaixo/ });
    expect(campo).toHaveValue("https://cardapio.com.br/bistro/pudim");
    expect(campo).toHaveAttribute("readonly");
    const selecionar = vi.spyOn(campo as HTMLInputElement, "select");
    fireEvent.focus(campo);
    expect(selecionar).toHaveBeenCalled();
  });

  it("cópia recusada pelo navegador também mostra o campo", async () => {
    simularNavegador({ writeText: vi.fn().mockRejectedValue(new Error("sem permissão")) });
    render(<BotaoCompartilhar dados={dados} />);
    await tocar();
    expect(screen.getByRole("textbox")).toHaveValue(`${window.location.origin}/bistro/pudim`);
  });
});
