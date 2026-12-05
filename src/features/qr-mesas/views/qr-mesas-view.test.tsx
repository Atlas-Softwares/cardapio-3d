import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QrMesasView } from "./qr-mesas-view";

const props = {
  restauranteSlug: "bistro-aurora",
  restauranteNome: "Bistrô Aurora",
  url: "https://cardapio.test/bistro-aurora",
  qrSvg: "<svg data-teste=\"qr\"></svg>",
};

describe("QrMesasView", () => {
  it("mostra o QR, a instrução e o link por extenso", () => {
    render(<QrMesasView {...props} copias={1} />);
    const cartoes = within(screen.getByRole("list", { name: "Cartões para imprimir" })).getAllByRole("listitem");
    expect(cartoes).toHaveLength(1);
    expect(within(cartoes[0]).getByRole("img", { name: "QR Code do cardápio de Bistrô Aurora" }).innerHTML).toContain("data-teste");
    expect(within(cartoes[0]).getByText("Aponte a câmera para ver o cardápio")).toBeInTheDocument();
    expect(within(cartoes[0]).getByText(props.url)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "QR do cardápio para as mesas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver cardápio público de Bistrô Aurora" })).toHaveAttribute("href", props.url);
    expect(within(cartoes[0]).getByRole("img")).toHaveClass("max-w-full", "aspect-square");
  });

  it("repete o cartão conforme as cópias por folha e marca a opção atual", () => {
    render(<QrMesasView {...props} copias={4} />);
    expect(within(screen.getByRole("list", { name: "Cartões para imprimir" })).getAllByRole("listitem")).toHaveLength(4);
    const opcoes = within(screen.getByRole("navigation", { name: "Cópias por folha" })).getAllByRole("link");
    expect(opcoes.map((link) => link.getAttribute("href"))).toEqual([1, 2, 4].map((n) =>
      `/painel/qr-mesas?restaurante=bistro-aurora&copias=${n}`));
    expect(screen.getByRole("link", { name: "4 por folha" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/painel?restaurante=bistro-aurora");
  });

  it("o botão Imprimir abre a impressão do navegador", () => {
    const imprimir = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<QrMesasView {...props} copias={2} />);
    screen.getByRole("button", { name: "Imprimir" }).click();
    expect(imprimir).toHaveBeenCalledOnce();
  });
});
