import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import type { DadosPainel, ProdutoPainel } from "../models/painel";
import { EntrarView } from "./entrar-view";
import { PainelView } from "./painel-view";
import type { PropsEditorModeloPainel } from "./produtos-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: vi.fn(async () => {}),
}));
vi.mock("../services/acoes-painel", () => ({ editarPainel: vi.fn() }));

/** Produto mínimo da lista do painel. */
function produto(id: string, nome: string): ProdutoPainel {
  return {
    id, slug: id, restauranteSlug: "demo", categoriaSlug: "pratos", nome, descricao: "Descrição", precoCentavos: 1000,
    foto: { url: "", descricao: "", ilustrativa: false },
  };
}

const base: DadosPainel = {
  restaurante: { slug: "demo", nome: "Casa de teste", logo: "", tema: TEMA_PADRAO },
  categorias: [{ id: "pratos-id", slug: "pratos", restauranteSlug: "demo", nome: "Pratos", ordem: 1 }],
  produtos: [produto("risoto", "Risoto"), produto("lasanha", "Lasanha")],
};

/** Editor simulado: mostra qual prato recebeu e o slug usado no QR. */
function EditorTeste({ nomeProduto, produtoSlug }: PropsEditorModeloPainel) {
  return <p>Editor 3D de {nomeProduto} ({produtoSlug})</p>;
}

afterEach(() => window.history.replaceState(null, "", "/"));

it("?produto= abre a ficha do prato direto no modelo 3D e some da URL ao fechar", () => {
  window.history.replaceState(null, "", "/painel?restaurante=demo&produto=risoto");
  render(<PainelView base={base} EditorModelo3D={EditorTeste} produtoInicial="risoto" />);
  expect(screen.getByText("Editor 3D de Risoto (risoto)")).toBeInTheDocument();
  expect(screen.getByText("Etapa 3 de 4: modelo 3D")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Voltar aos produtos" }));
  expect(screen.getByRole("heading", { name: "Produtos" })).toBeInTheDocument();
  expect(window.location.search).toBe("?restaurante=demo");
});

it("ignora ?produto= de um prato que não existe e mostra a lista", () => {
  render(<PainelView base={base} EditorModelo3D={EditorTeste} produtoInicial="nao-existe" />);
  expect(screen.getByRole("heading", { name: "Produtos" })).toBeInTheDocument();
  expect(screen.queryByText(/Editor 3D de/)).not.toBeInTheDocument();
});

it("a entrada guarda o ?volta= para o login devolver ao produto", () => {
  window.history.replaceState(null, "", "/painel/entrar?volta=%2Fpainel%3Frestaurante%3Ddemo%26produto%3Drisoto");
  const { container } = render(<EntrarView />);
  expect(container.querySelector('input[type="hidden"][name="volta"]')).toHaveValue("/painel?restaurante=demo&produto=risoto");
});

it("a entrada sem ?volta= não envia o campo", () => {
  window.history.replaceState(null, "", "/painel/entrar");
  const { container } = render(<EntrarView />);
  expect(container.querySelector('input[name="volta"]')).toBeNull();
});
