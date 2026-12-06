import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import type { DadosPainel, EdicaoPainel } from "../models/painel";
import { editarPainel } from "../services/acoes-painel";
import { PainelView } from "./painel-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: vi.fn(async () => {}),
}));
vi.mock("../services/acoes-painel", () => ({ editarPainel: vi.fn() }));

/** Restaurante que tinha inglês e espanhol ligados e traduções gravadas antes do MVP só em português. */
const base: DadosPainel = {
  restaurante: { slug: "demo", nome: "Casa de teste", logo: "", tema: TEMA_PADRAO, idiomas: ["en", "es"] },
  categorias: [{
    id: "bebidas-id", slug: "bebidas", restauranteSlug: "demo", nome: "Bebidas", ordem: 1,
    traducoes: { en: { nome: "Drinks" } },
  }],
  produtos: [{
    id: "suco", slug: "suco", restauranteSlug: "demo", categoriaSlug: "bebidas", nome: "Suco", descricao: "Copo de 300 ml.",
    precoCentavos: 990, foto: { url: "/foto.png", descricao: "Suco", ilustrativa: false },
    dimensoes: { larguraCm: 8, profundidadeCm: 8, alturaCm: 14 }, traducoes: { es: { nome: "Jugo" } },
  }],
};

/** Última edição enviada ao servidor. */
function ultimaEdicao(): EdicaoPainel {
  const chamadas = vi.mocked(editarPainel).mock.calls;
  return chamadas[chamadas.length - 1][1] as EdicaoPainel;
}

/** Abre uma seção do menu do painel. */
function abrir(secao: string) {
  render(<PainelView base={base} />);
  fireEvent.click(screen.getByRole("button", { name: secao }));
}

beforeEach(() => {
  vi.mocked(editarPainel).mockReset();
  vi.mocked(editarPainel).mockImplementation(async () => ({ dados: base }));
  localStorage.clear();
});

describe("MVP só em português no painel (IDIOMAS_LIGADOS = false)", () => {
  it("Aparência não mostra a escolha de idiomas", () => {
    abrir("Aparência do cardápio");
    expect(screen.queryByRole("group", { name: "Idiomas do cardápio" })).not.toBeInTheDocument();
    expect(screen.queryByText(/\?lang=/)).not.toBeInTheDocument();
  });

  it("Categorias edita sem campos de tradução e não apaga a tradução gravada", async () => {
    abrir("Categorias");
    fireEvent.click(screen.getByRole("button", { name: "Editar Bebidas" }));
    expect(screen.queryByRole("textbox", { name: "Nome em inglês" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar categoria" }));
    await screen.findByText("Categoria salva.");
    // Sem o campo, o servidor mantém a coluna como está (nada é apagado).
    expect(ultimaEdicao()).not.toHaveProperty("traducoes");
  });

  it("Produtos edita sem campos de tradução e envia o produto sem traduções", async () => {
    abrir("Produtos");
    fireEvent.click(screen.getByRole("button", { name: "Editar Suco" }));
    expect(screen.queryByRole("textbox", { name: "Nome em espanhol" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    await vi.waitFor(() => expect(editarPainel).toHaveBeenCalled());
    expect((ultimaEdicao() as Extract<EdicaoPainel, { tipo: "produto" }>).valor).not.toHaveProperty("traducoes");
  });
});
