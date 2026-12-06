import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const acoes = vi.hoisted(() => ({ gerarNovosQrs: vi.fn() }));
vi.mock("../services/acoes-qr-mesas", () => acoes);

import { QrMesasView } from "./qr-mesas-view";

/** Cartões de teste da mesa 1 até `quantidade`. */
const cartoes = (quantidade: number) => Array.from({ length: quantidade }, (_, indice) => ({
  mesa: indice + 1,
  url: `https://cardapio.test/bistro-aurora?mesa=${indice + 1}`,
  qrSvg: `<svg data-teste="qr-${indice + 1}"></svg>`,
}));

const props = {
  restauranteSlug: "bistro-aurora",
  restauranteNome: "Bistrô Aurora",
  url: "https://cardapio.test/bistro-aurora",
};

describe("QrMesasView", () => {
  it("avisa que os QRs reimpressos levam a assinatura e alerta quando ela falta", () => {
    const { rerender } = render(<QrMesasView {...props} cartoes={cartoes(1)} copias={1} />);
    expect(screen.getByText(/versão 1 dos QRs/)).toBeInTheDocument();
    expect(screen.getByText(/os cartões impressos antes deixam de chamar o garçom/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<QrMesasView {...props} cartoes={cartoes(1)} copias={1} semAssinatura />);
    expect(screen.getByRole("alert")).toHaveTextContent("Os QRs estão sem assinatura e não vão chamar o garçom.");
  });

  it("'Gerar novos QRs' pede confirmação em tom de perigo, sem lixeira, e anuncia o resultado", async () => {
    acoes.gerarNovosQrs.mockReset().mockResolvedValueOnce(2).mockRejectedValueOnce(new Error("rede"));
    const usuario = userEvent.setup();
    render(<QrMesasView {...props} cartoes={cartoes(1)} copias={1} versaoQr={2} />);
    expect(screen.getByText(/versão 2 dos QRs/)).toBeInTheDocument();

    // Cancelar não troca nada.
    await usuario.click(screen.getByRole("button", { name: "Gerar novos QRs" }));
    const dialogo = await screen.findByRole("dialog", { name: "Gerar novos QRs das mesas?" });
    expect(dialogo).toHaveAccessibleDescription(/Os cartões já impressos deixam de chamar o garçom/);
    await usuario.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(acoes.gerarNovosQrs).not.toHaveBeenCalled();

    // Confirmar gera para o restaurante da página.
    await usuario.click(screen.getByRole("button", { name: "Gerar novos QRs" }));
    const confirmar = within(await screen.findByRole("dialog")).getByRole("button", { name: "Gerar novos QRs" });
    expect(confirmar.querySelector("svg")).toBeNull();
    await usuario.click(confirmar);
    expect(acoes.gerarNovosQrs).toHaveBeenCalledWith("bistro-aurora");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Novos QRs gerados. Imprima e troque os cartões das mesas."));

    // Falha vira mensagem de erro, e o botão volta.
    await usuario.click(screen.getByRole("button", { name: "Gerar novos QRs" }));
    await usuario.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Gerar novos QRs" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Não foi possível gerar novos QRs. Tente de novo."));
    expect(screen.getByRole("button", { name: "Gerar novos QRs" })).toBeEnabled();
  });

  it("mostra um cartão por mesa com o número, o QR da mesa e o link por extenso", () => {
    render(<QrMesasView {...props} cartoes={cartoes(1)} copias={1} />);
    const cartao = within(screen.getByRole("list", { name: "Folha 1" })).getByRole("listitem");
    expect(within(cartao).getByText("Mesa 1")).toBeInTheDocument();
    const qr = within(cartao).getByRole("img", { name: "QR Code do cardápio de Bistrô Aurora, mesa 1" });
    expect(qr.innerHTML).toContain("qr-1");
    expect(qr).toHaveClass("max-w-full", "aspect-square");
    expect(within(cartao).getByText("Aponte a câmera para ver o cardápio")).toBeInTheDocument();
    expect(within(cartao).getByText("https://cardapio.test/bistro-aurora?mesa=1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "QR das mesas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver cardápio público de Bistrô Aurora" })).toHaveAttribute("href", props.url);
    expect(screen.getByText(/1 mesa em 1 folha\./)).toBeInTheDocument();
  });

  it("separa as mesas em folhas conforme os cartões por folha e marca a opção atual", () => {
    render(<QrMesasView {...props} cartoes={cartoes(5)} copias={4} />);
    const folhas = within(screen.getByRole("region", { name: "Cartões para imprimir" })).getAllByRole("list");
    expect(folhas).toHaveLength(2);
    expect(folhas[0]).toHaveClass("print:break-after-page");
    expect(within(folhas[0]).getAllByRole("listitem")).toHaveLength(4);
    expect(within(folhas[1]).getByText("Mesa 5")).toBeInTheDocument();
    expect(screen.getByText(/5 mesas em 2 folhas\./)).toBeInTheDocument();
    const opcoes = within(screen.getByRole("navigation", { name: "Cartões por folha" })).getAllByRole("link");
    expect(opcoes.map((link) => link.getAttribute("href"))).toEqual([1, 2, 4].map((n) =>
      `/painel/qr-mesas?restaurante=bistro-aurora&copias=${n}`));
    expect(screen.getByRole("link", { name: "4 por folha" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/painel?restaurante=bistro-aurora");
  });

  it("o botão Imprimir abre a impressão do navegador", () => {
    const imprimir = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<QrMesasView {...props} cartoes={cartoes(2)} copias={2} />);
    screen.getByRole("button", { name: "Imprimir" }).click();
    expect(imprimir).toHaveBeenCalledOnce();
  });
});
