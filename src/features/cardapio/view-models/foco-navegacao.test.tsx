import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TituloProduto } from "../views/titulo-produto";
import { consumirFoco, limparFocoNavegacao, registrarAberturaDoProduto, registrarVoltaAoCardapio, topoDoCardAberto } from "./foco-navegacao";
import { LinkVoltarCardapio } from "./link-voltar-cardapio";
import { useRestaurarCard } from "./navegacao-cardapio";

afterEach(() => {
  limparFocoNavegacao();
  history.replaceState(null, "", "/");
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** Cria o item da lista com o link do card, numa posição simulada da tela. */
function criarCard(topo: number) {
  const item = document.createElement("li");
  item.id = "produto-abacate";
  item.innerHTML = '<a href="/demo/abacate">Abacate R$ 12,90</a>';
  item.getBoundingClientRect = () => ({ top: topo } as DOMRect);
  item.scrollIntoView = vi.fn();
  document.body.append(item);
  return item;
}

/** Roda o quadro agendado pela restauração do card. */
function restaurar() {
  const agendar = vi.spyOn(window, "requestAnimationFrame").mockImplementation((quadro) => {
    quadro(0);
    return 1;
  });
  const { unmount } = renderHook(() => useRestaurarCard("", false));
  expect(agendar).toHaveBeenCalledOnce();
  unmount();
}

describe("pedidos de foco", () => {
  it("valem uma vez e só para a tela pedida", () => {
    expect(consumirFoco("produto")).toBe(false);
    registrarAberturaDoProduto("produto-abacate", 345);
    expect(consumirFoco("lista")).toBe(false);
    expect(consumirFoco("produto")).toBe(true);
    expect(consumirFoco("produto")).toBe(false);
    expect(topoDoCardAberto("produto-abacate")).toBe(345);
    expect(topoDoCardAberto("produto-suco")).toBeUndefined();
    registrarVoltaAoCardapio();
    expect(consumirFoco("lista")).toBe(true);
  });
});

describe("volta ao cardápio", () => {
  it("devolve o card à mesma distância do topo e o foco ao link do card", () => {
    history.replaceState(null, "", "/demo?q=a#produto-abacate");
    const item = criarCard(422);
    const rolar = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    registrarAberturaDoProduto("produto-abacate", 345);
    registrarVoltaAoCardapio();
    restaurar();
    expect(rolar).toHaveBeenCalledWith(0, 77);
    expect(item.scrollIntoView).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Abacate R$ 12,90" })).toHaveFocus();
  });

  it("sem registro do card (recarga ou link direto), alinha ao topo e não move o foco", () => {
    history.replaceState(null, "", "/demo#produto-abacate");
    const item = criarCard(600);
    const rolar = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    restaurar();
    expect(item.scrollIntoView).toHaveBeenCalledOnce();
    expect(rolar).not.toHaveBeenCalled();
    expect(document.body).toHaveFocus();
  });

  it("o link “Cardápio” pede o foco no card de origem", () => {
    const aoClicar = vi.fn();
    render(<LinkVoltarCardapio href="/demo#produto-abacate" onClick={aoClicar}>Voltar ao cardápio</LinkVoltarCardapio>);
    fireEvent.click(screen.getByRole("link", { name: "Voltar ao cardápio" }));
    expect(aoClicar).toHaveBeenCalledOnce();
    expect(consumirFoco("lista")).toBe(true);
  });
});

describe("TituloProduto", () => {
  it("recebe o foco quando o cliente chega tocando num card, com a página no topo (A2)", () => {
    const rolar = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    registrarAberturaDoProduto("produto-abacate", 345);
    render(<TituloProduto>Abacate</TituloProduto>);
    expect(rolar).toHaveBeenCalledWith(0, 0);
    rolar.mockRestore();
    const titulo = screen.getByRole("heading", { level: 1, name: "Abacate" });
    expect(titulo).toHaveFocus();
    expect(titulo).toHaveAttribute("tabindex", "-1");
  });

  it("aberto direto (QR ou endereço), deixa o foco e a rolagem onde estão", () => {
    const rolar = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    render(<TituloProduto>Abacate</TituloProduto>);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
    expect(rolar).not.toHaveBeenCalled();
    rolar.mockRestore();
  });
});
