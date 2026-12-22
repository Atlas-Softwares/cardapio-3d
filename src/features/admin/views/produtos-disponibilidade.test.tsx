import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import type { DadosPainel, ProdutoPainel } from "../models/painel";
import { editarPainel } from "../services/acoes-painel";
import { PainelView } from "./painel-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: vi.fn(async () => {}),
}));
vi.mock("../services/acoes-painel", () => ({ editarPainel: vi.fn() }));

/** Produto mínimo da lista do painel. */
function produto(id: string, nome: string, extra: Partial<ProdutoPainel> = {}): ProdutoPainel {
  return {
    id, slug: id, restauranteSlug: "demo", categoriaSlug: "pratos", nome, descricao: "Descrição", precoCentavos: 1000,
    foto: { url: "", descricao: "", ilustrativa: false }, ...extra,
  };
}

const base: DadosPainel = {
  restaurante: { slug: "demo", nome: "Casa de teste", logo: "", tema: TEMA_PADRAO },
  categorias: [{ id: "pratos-id", slug: "pratos", restauranteSlug: "demo", nome: "Pratos", ordem: 1 }],
  produtos: [produto("risoto", "Risoto"), produto("lasanha", "Lasanha", { esgotadoHoje: true, destaque: true })],
};

/** Abre a lista de produtos do painel. */
function abrirProdutos(dados = base) {
  render(<PainelView base={dados} />);
  fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
}

/** Responde ao diálogo de confirmação aberto agora e devolve o diálogo. */
async function responder(nomeDialogo: string, botao: string) {
  const dialogo = await screen.findByRole("dialog", { name: nomeDialogo });
  fireEvent.click(within(dialogo).getByRole("button", { name: botao }));
  return dialogo;
}

beforeEach(() => vi.mocked(editarPainel).mockReset());

describe("esgotado hoje e destaques no painel", () => {
  it("mostra o estado de cada prato com botões alternáveis de 44 px e o total de destaques", () => {
    abrirProdutos();
    expect(screen.getByText("Destaques: 1 de 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Esgotado hoje: Risoto" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Destaque: Risoto" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Esgotado hoje: Lasanha" })).toHaveAttribute("aria-pressed", "true");
    const destaque = screen.getByRole("button", { name: "Destaque: Lasanha" });
    expect(destaque).toHaveAttribute("aria-pressed", "true");
    expect(destaque).toHaveClass("min-h-toque", "aria-pressed:text-marca-primaria");
    expect(screen.getByText(/Pratos · R\$\s10,00 · Esgotado hoje · Em destaque/)).toBeInTheDocument();
  });

  it("marca como esgotado só depois da confirmação, com botão neutro, e anuncia o resultado", async () => {
    vi.mocked(editarPainel).mockResolvedValue({ dados: {
      ...base, produtos: [{ ...base.produtos[0], esgotadoHoje: true }, base.produtos[1]],
    } });
    abrirProdutos();
    fireEvent.click(screen.getByRole("button", { name: "Esgotado hoje: Risoto" }));
    const dialogo = await responder("Marcar “Risoto” como esgotado hoje?", "Cancelar");
    expect(dialogo).toHaveAccessibleDescription("No cardápio ele aparece como esgotado, no fim da categoria. Amanhã volta sozinho.");
    expect(editarPainel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Esgotado hoje: Risoto" }));
    const confirmar = within(await screen.findByRole("dialog")).getByRole("button", { name: "Marcar esgotado" });
    // Ação que se desfaz: botão principal do painel, sem o vermelho nem a lixeira da exclusão.
    expect(confirmar).not.toHaveClass("bg-status-erro-icone");
    expect(confirmar.querySelector("svg")).toBeNull();
    fireEvent.click(confirmar);
    expect(await screen.findByText("“Risoto” marcado como esgotado hoje.")).toHaveAttribute("role", "status");
    expect(editarPainel).toHaveBeenCalledWith("demo", { tipo: "esgotado", id: "risoto", esgotado: true });
    // A lista usa useDeferredValue: sob carga, o anúncio pode chegar antes do botão atualizar.
    await waitFor(() => expect(screen.getByRole("button", { name: "Esgotado hoje: Risoto" })).toHaveAttribute("aria-pressed", "true"));
  });

  it("devolve ao cardápio e tira o destaque pelos mesmos botões", async () => {
    vi.mocked(editarPainel).mockResolvedValue({ dados: base });
    abrirProdutos();
    fireEvent.click(screen.getByRole("button", { name: "Esgotado hoje: Lasanha" }));
    await responder("“Lasanha” voltou hoje?", "Disponível de novo");
    expect(await screen.findByText("“Lasanha” disponível de novo.")).toBeInTheDocument();
    expect(editarPainel).toHaveBeenLastCalledWith("demo", { tipo: "esgotado", id: "lasanha", esgotado: false });

    fireEvent.click(screen.getByRole("button", { name: "Destaque: Lasanha" }));
    await responder("Tirar “Lasanha” dos destaques?", "Tirar destaque");
    expect(await screen.findByText("“Lasanha” saiu dos destaques.")).toBeInTheDocument();
    expect(editarPainel).toHaveBeenLastCalledWith("demo", { tipo: "destaque", id: "lasanha", destaque: false });
  });

  it("destaca um prato e mostra o erro do limite devolvido pelo servidor", async () => {
    vi.mocked(editarPainel)
      .mockResolvedValueOnce({ dados: base })
      .mockResolvedValueOnce({ erro: "Limite de 3 destaques atingido. Tire o destaque de outro prato antes." });
    abrirProdutos();
    fireEvent.click(screen.getByRole("button", { name: "Destaque: Risoto" }));
    const dialogo = await responder("Destacar “Risoto”?", "Destacar");
    expect(dialogo).toHaveAccessibleDescription("Ele aparece na seção Destaques, no topo do cardápio. Cabem até 3 pratos.");
    expect(await screen.findByText("“Risoto” em destaque.")).toBeInTheDocument();
    expect(editarPainel).toHaveBeenLastCalledWith("demo", { tipo: "destaque", id: "risoto", destaque: true });

    fireEvent.click(screen.getByRole("button", { name: "Destaque: Risoto" }));
    await responder("Destacar “Risoto”?", "Destacar");
    expect(await screen.findByText("Limite de 3 destaques atingido. Tire o destaque de outro prato antes."))
      .toHaveAttribute("role", "alert");
  });
});
