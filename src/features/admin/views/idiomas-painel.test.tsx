import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import type { IdiomaExtra } from "@/features/idiomas/models/idiomas";
import type { DadosPainel, EdicaoPainel } from "../models/painel";
import { editarPainel } from "../services/acoes-painel";
import { PainelView } from "./painel-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: vi.fn(async () => {}),
}));
vi.mock("../services/acoes-painel", () => ({ editarPainel: vi.fn() }));
// O MVP sai só em português (IDIOMAS_LIGADOS = false). Estes testes ligam a chave para continuar
// conferindo a configuração de idiomas e as traduções, que voltam ao trocar a constante para true.
// O comportamento padrão, sem idiomas, está em so-portugues-painel.test.tsx.
vi.mock("@/features/idiomas/models/idiomas", async (original) => {
  const modulo = await original<typeof import("@/features/idiomas/models/idiomas")>();
  return { ...modulo, IDIOMAS_LIGADOS: true, idiomasAtivos: (ligados?: readonly IdiomaExtra[]) => modulo.idiomasAtivos(ligados, true) };
});

/** Dados do painel com os idiomas ligados pedidos. */
function dados(idiomas: IdiomaExtra[] = []): DadosPainel {
  return {
    restaurante: { slug: "demo", nome: "Casa de teste", logo: "", tema: TEMA_PADRAO, idiomas },
    categorias: [{
      id: "bebidas-id", slug: "bebidas", restauranteSlug: "demo", nome: "Bebidas", ordem: 1,
      traducoes: { en: { nome: "Drinks" }, es: { nome: "Bebidas" } },
    }],
    produtos: [{
      id: "suco", slug: "suco", restauranteSlug: "demo", categoriaSlug: "bebidas", nome: "Suco", descricao: "Copo de 300 ml.",
      precoCentavos: 990, foto: { url: "/foto.png", descricao: "Suco", ilustrativa: false },
      dimensoes: { larguraCm: 8, profundidadeCm: 8, alturaCm: 14 }, traducoes: { es: { nome: "Jugo" } },
    }],
  };
}

/** Última edição enviada ao servidor. */
function ultimaEdicao(): EdicaoPainel {
  const chamadas = vi.mocked(editarPainel).mock.calls;
  return chamadas[chamadas.length - 1][1] as EdicaoPainel;
}

/** Abre uma seção do menu do painel. */
function abrir(base: DadosPainel, secao: string) {
  render(<PainelView base={base} />);
  fireEvent.click(screen.getByRole("button", { name: secao }));
}

beforeEach(() => {
  vi.mocked(editarPainel).mockReset();
  vi.mocked(editarPainel).mockImplementation(async () => ({ dados: dados(["en"]) }));
  localStorage.clear();
});

describe("Aparência: idiomas do cardápio", () => {
  it("caixas de inglês e espanhol, com ajuda sobre ?lang", () => {
    abrir(dados(["es"]), "Aparência do cardápio");
    const grupo = screen.getByRole("group", { name: "Idiomas do cardápio" });
    expect(within(grupo).getByRole("checkbox", { name: "Inglês" })).not.toBeChecked();
    expect(within(grupo).getByRole("checkbox", { name: "Espanhol" })).toBeChecked();
    expect(grupo).toHaveAccessibleDescription(/\?lang=en ou \?lang=es/);
  });

  it("ligar e desligar envia a lista na ordem fixa", async () => {
    abrir(dados(["es"]), "Aparência do cardápio");
    fireEvent.click(screen.getByRole("checkbox", { name: "Inglês" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar aparência" }));
    expect(await screen.findByText("Aparência salva.")).toBeInTheDocument();
    expect(ultimaEdicao()).toMatchObject({ tipo: "identidade", valor: { idiomas: ["en", "es"] } });

    fireEvent.click(screen.getByRole("checkbox", { name: "Espanhol" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar aparência" }));
    await screen.findByText("Aparência salva.");
    expect(ultimaEdicao()).toMatchObject({ valor: { idiomas: ["en"] } });
  });
});

describe("Categorias: tradução do nome", () => {
  it("sem idioma ligado, não há campos e nada de tradução é enviado", async () => {
    abrir(dados(), "Categorias");
    expect(screen.queryByRole("group", { name: /opcional/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Nome da categoria"), { target: { value: "Sobremesas" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar categoria" }));
    await screen.findByText("Categoria salva.");
    expect(ultimaEdicao()).not.toHaveProperty("traducoes");
  });

  it("editar traz a tradução gravada só dos idiomas ligados e envia todas", async () => {
    abrir(dados(["en"]), "Categorias");
    fireEvent.click(screen.getByRole("button", { name: "Editar Bebidas" }));
    expect(screen.getByRole("textbox", { name: "Nome em inglês" })).toHaveValue("Drinks");
    expect(screen.queryByRole("textbox", { name: "Nome em espanhol" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Nome em inglês" }), { target: { value: "Beverages" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar categoria" }));
    await screen.findByText("Categoria salva.");
    // A tradução em espanhol (idioma desligado agora) segue guardada, sem ser apagada.
    expect(ultimaEdicao()).toEqual({
      tipo: "categoria", id: "bebidas-id", nome: "Bebidas",
      traducoes: { en: { nome: "Beverages" }, es: { nome: "Bebidas" } },
    });
    expect(screen.getByRole("textbox", { name: "Nome em inglês" })).toHaveValue("");
  });

  it("cancelar a edição limpa os campos de tradução", () => {
    abrir(dados(["en"]), "Categorias");
    fireEvent.click(screen.getByRole("button", { name: "Editar Bebidas" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("textbox", { name: "Nome em inglês" })).toHaveValue("");
  });
});

describe("Produtos: tradução de nome e descrição", () => {
  it("campos em Foto e dados, com o que já foi gravado, e envio junto do produto", async () => {
    abrir(dados(["en", "es"]), "Produtos");
    fireEvent.click(screen.getByRole("button", { name: "Editar Suco" }));
    expect(screen.getByRole("textbox", { name: "Nome em espanhol" })).toHaveValue("Jugo");
    fireEvent.change(screen.getByRole("textbox", { name: "Nome em inglês" }), { target: { value: "Orange juice" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Descrição em inglês" }), { target: { value: "300 ml glass." } });
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    await vi.waitFor(() => expect(editarPainel).toHaveBeenCalled());
    expect(ultimaEdicao()).toMatchObject({
      tipo: "produto", id: "suco",
      valor: { traducoes: { es: { nome: "Jugo" }, en: { nome: "Orange juice", descricao: "300 ml glass." } } },
    });
  });

  it("erro de tradução volta para a etapa Foto e dados", async () => {
    vi.mocked(editarPainel).mockResolvedValue({ erro: "A tradução passou de 100 caracteres." });
    abrir(dados(["en"]), "Produtos");
    fireEvent.click(screen.getByRole("button", { name: "Editar Suco" }));
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    expect(await screen.findByText("A tradução passou de 100 caracteres.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Foto e dados" })).toHaveAttribute("aria-current", "step");
  });

  it("sem idioma ligado, o produto vai sem o campo de traduções", async () => {
    abrir(dados(), "Produtos");
    fireEvent.click(screen.getByRole("button", { name: "Editar Suco" }));
    expect(screen.queryByRole("textbox", { name: "Nome em inglês" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    await vi.waitFor(() => expect(editarPainel).toHaveBeenCalled());
    expect((ultimaEdicao() as Extract<EdicaoPainel, { tipo: "produto" }>).valor).not.toHaveProperty("traducoes");
  });
});
