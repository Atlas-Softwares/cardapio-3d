import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { QrAvaliacao } from "./qr-avaliacao";

/** Avaliação de exemplo: link do Google e um SVG marcado para achar nos testes. */
const AVALIACAO = { url: "https://g.page/r/abc/review", qrSvg: '<svg data-testid="qr"></svg>' };

/** Renderiza o QR e devolve o botão do cabeçalho e o diálogo. */
function renderizar() {
  render(<QrAvaliacao avaliacao={AVALIACAO} />);
  const botao = screen.getByRole("button", { name: "Avalie no Google" });
  const dialogo = screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;
  return { botao, dialogo };
}

/** Abre o diálogo pelo botão do cabeçalho. */
async function abrir() {
  const user = userEvent.setup();
  const elementos = renderizar();
  await user.click(elementos.botao);
  return { user, ...elementos };
}

describe("QrAvaliacao", () => {
  it("mostra no cabeçalho um botão com o QR pequeno, sem navegar", () => {
    const { botao, dialogo } = renderizar();
    expect(botao).toHaveAttribute("aria-haspopup", "dialog");
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(botao).not.toHaveAttribute("href");
    expect(within(botao).getByTestId("qr")).toBeInTheDocument();
    expect(dialogo.open).toBe(false);
  });

  it("abre o diálogo com título, QR grande, texto e foco nele", async () => {
    const { botao, dialogo } = await abrir();
    expect(dialogo).toHaveClass("movimento-dialogo");
    expect(botao).toHaveClass("movimento-pressionar");
    expect(dialogo.open).toBe(true);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(dialogo).toHaveFocus();
    expect(screen.getByRole("dialog", { name: "Avalie a gente no Google" })).toHaveAccessibleDescription(
      "Aponte a câmera de outro celular para o código, ou toque no botão para abrir a página de avaliação.",
    );
    const qr = within(dialogo).getByRole("img", { name: "QR Code da página de avaliação no Google" });
    expect(within(qr).getByTestId("qr")).toBeInTheDocument();
  });

  it("tem o link direto para a avaliação, em nova aba e sem acesso à página de origem", async () => {
    const { dialogo } = await abrir();
    // O nome acessível avisa que abre em nova aba (texto só para leitores de tela).
    const link = within(dialogo).getByRole("link", { name: /^Abrir avaliação no Google\s*\(abre em nova aba\)$/ });
    expect(link).toHaveAttribute("href", AVALIACAO.url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("fecha pelo botão Fechar e devolve o foco ao botão do cabeçalho", async () => {
    const { user, botao, dialogo } = await abrir();
    await user.click(within(dialogo).getByRole("button", { name: "Fechar" }));
    expect(dialogo.open).toBe(false);
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(botao).toHaveFocus();
  });

  it("fecha com Esc e devolve o foco", async () => {
    const { user, botao, dialogo } = await abrir();
    await user.keyboard("{Escape}");
    expect(dialogo.open).toBe(false);
    expect(botao).toHaveFocus();
  });

  it("fecha com o evento cancel do navegador (Esc nativo)", async () => {
    const { botao, dialogo } = await abrir();
    fireEvent(dialogo, new Event("cancel", { cancelable: true }));
    expect(dialogo.open).toBe(false);
    expect(botao).toHaveFocus();
  });

  it("fecha ao tocar fora do quadro, mas não ao tocar dentro dele", async () => {
    const { user, dialogo } = await abrir();
    await user.click(within(dialogo).getByText(/Aponte a câmera/));
    expect(dialogo.open).toBe(true);
    await user.click(dialogo);
    expect(dialogo.open).toBe(false);
  });
});
