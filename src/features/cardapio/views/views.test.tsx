import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO, RESTAURANTES_DEMO } from "../services/dados-demo";
import { montarCardapio } from "../view-models/cardapio-view-model";
import { montarListaRestaurantes } from "../view-models/lista-restaurantes-view-model";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { CabecalhoRestaurante } from "./cabecalho-restaurante";
import { CardapioView } from "./cardapio-view";
import { ListaRestaurantesView } from "./lista-restaurantes-view";
import { ProdutoView } from "./produto-view";
import { TemaRestaurante } from "./tema-restaurante";

afterEach(() => window.history.replaceState(null, "", "/"));

/** Busca um produto da demo pelo slug. */
function produtoDemo(slug: string) {
  const produto = PRODUTOS_DEMO.find((p) => p.slug === slug);
  if (!produto) throw new Error(`produto ${slug} não existe`);
  return produto;
}

describe("CabecalhoRestaurante", () => {
  it("mostra logo, nome e o QR clicável que abre em nova aba", () => {
    render(
      <CabecalhoRestaurante
        cabecalho={{
          nome: "Restaurante R",
          logo: "/modelos/r/logo.svg",
          hrefCardapio: "/r",
          avaliacao: { url: "https://g.page/r/abc/review", qrSvg: '<svg data-testid="qr"></svg>' },
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "Restaurante R" })).toHaveAttribute("href", "/r");
    // O QR abre um diálogo (detalhes em qr-avaliacao.test.tsx); o link fica dentro dele.
    const qr = screen.getByRole("button", { name: "Avalie no Google" });
    expect(within(qr).getByTestId("qr")).toBeInTheDocument();
    expect(screen.getAllByTestId("qr")).toHaveLength(1);
    fireEvent.click(qr);
    const link = screen.getByRole("link", { name: /Abrir avaliação no Google/ });
    expect(link).toHaveAttribute("href", "https://g.page/r/abc/review");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("não mostra o QR quando não há avaliação", () => {
    render(
      <CabecalhoRestaurante cabecalho={{ nome: "R", logo: "/modelos/r/logo.svg", hrefCardapio: "/r", avaliacao: null }} />,
    );
    expect(screen.queryByRole("button", { name: /Avalie no Google/ })).not.toBeInTheDocument();
  });
});

describe("TemaRestaurante", () => {
  it("aplica as variáveis do tema no contêiner", () => {
    render(
      <TemaRestaurante estilo={{ "--marca-primaria": "#123456" } as React.CSSProperties}>
        <p>conteúdo</p>
      </TemaRestaurante>,
    );
    expect(screen.getByTestId("tema-restaurante").style.getPropertyValue("--marca-primaria")).toBe("#123456");
    expect(screen.getByText("conteúdo")).toBeInTheDocument();
  });
});

describe("CardapioView", () => {
  it("lista categorias com âncoras e cards com o selo 'Disponível em 3D' onde há modelo", () => {
    render(<CardapioView nomeRestaurante="Demo" secoes={montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO)} />);

    const nav = screen.getByRole("navigation", { name: "Categorias" });
    expect(within(nav).getByRole("link", { name: "Entradas" })).toHaveAttribute("href", "#categoria-entradas");
    expect(document.getElementById("categoria-entradas")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Bebidas" })).toBeInTheDocument();

    const abacate = screen.getByRole("link", { name: /Abacate \(modelo demonstrativo\)/ });
    expect(abacate).toHaveAttribute("href", "/demo/abacate-demonstrativo");
    expect(within(abacate).getByText("Disponível em 3D")).toBeInTheDocument();
    // Descrição curta em 1 linha no card (Figma: "Card de produto").
    expect(within(abacate).getByText(/./, { selector: "p.truncate" })).toBeInTheDocument();
    expect(within(abacate).getByRole("img", { name: "Ilustração de meio abacate com caroço" })).toBeInTheDocument();

    const pao = screen.getByRole("link", { name: /Pão de queijo/ });
    expect(within(pao).queryByText("Disponível em 3D")).not.toBeInTheDocument();
    expect(within(pao).getByText(/R\$\s18,90/)).toBeInTheDocument();
  });

  it("mostra aviso quando não há produtos", () => {
    render(<CardapioView nomeRestaurante="Vazio" secoes={[]} />);
    expect(screen.getByText(/Cardápio em preparação/)).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});

describe("ProdutoView", () => {
  it("produto com modelo: capa no palco, preço, encaixe do visualizador e medidas", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("prato-referencia-28cm"))} />);

    expect(screen.getByRole("heading", { level: 1, name: "Prato de referência — teste de escala" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute(
      "href",
      "/demo#produto-prato-referencia-28cm",
    );
    expect(screen.getByText("Imagem ilustrativa")).toBeInTheDocument();

    const slot = document.querySelector('[data-slot="visualizador-3d"]');
    expect(slot).toBeInTheDocument();
    expect(slot).toHaveAttribute("data-glb", "/modelos/demo/prato-teste-28cm.glb");
    // O visualizador começa pela capa (a foto do produto) e só carrega o GLB quando o cliente pede.
    expect(screen.getByRole("button", { name: "Girar em 3D" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ver na minha mesa/ }).closest(".fixed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Tamanho real do prato" })).toBeInTheDocument();

    expect(screen.getByText("Largura").nextElementSibling).toHaveTextContent("28 cm");
    expect(screen.getByText("Altura").nextElementSibling).toHaveTextContent("2,5 cm");
    expect(screen.getByText(/Escala conferida no arquivo 3D/)).toBeInTheDocument();
  });

  it("volta ao card do produto preservando a busca e o filtro 3D", () => {
    window.history.replaceState(null, "", "/demo/abacate-demonstrativo?q=Abacate&3d=1");
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("abacate-demonstrativo"))} />);
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute(
      "href", "/demo?q=Abacate&3d=1#produto-abacate-demonstrativo",
    );
  });

  it("modelo demonstrativo mostra o aviso e o crédito", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("abacate-demonstrativo"))} />);
    expect(screen.getByText(/não reproduz o prato servido/)).toBeInTheDocument();
    expect(screen.getByText(/Crédito: .*Khronos/)).toBeInTheDocument();
  });

  it("produto sem modelo: só a foto, sem visualizador nem medidas", () => {
    render(<ProdutoView produto={montarDetalheProduto("demo", produtoDemo("suco-de-laranja"))} />);
    expect(screen.getByRole("img", { name: "Ilustração de um copo de suco de laranja" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="visualizador-3d"]')).not.toBeInTheDocument();
    expect(screen.queryByText("Tamanho real do prato")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ver na minha mesa/ })).not.toBeInTheDocument();
  });
});

describe("ListaRestaurantesView", () => {
  it("lista os restaurantes de demonstração com link", () => {
    render(<ListaRestaurantesView restaurantes={montarListaRestaurantes([...RESTAURANTES_DEMO, RESTAURANTE_EXTRA])} />);
    expect(screen.getByRole("link", { name: /Restaurante Demonstração/ })).toHaveAttribute("href", "/demo");
    expect(screen.getByRole("link", { name: /Casa Noturna/ })).toHaveAttribute("href", "/casa-noturna");
  });
});
