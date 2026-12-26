import { fireEvent, render, screen, within } from "@testing-library/react";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { obterBanco } from "@/server/db/cliente";
import { categorias, produtos, restaurantes } from "@/server/db/schema";
import { RESTAURANTE_EXTRA } from "@/test/restaurante-extra";
import { removerRestauranteExtra, semearRestauranteExtra } from "@/test/semear-restaurante-extra";

import ProdutoPage, {
  generateMetadata as metadataProduto,
  generateStaticParams as paramsProduto,
} from "./[produto]/page";
import RestauranteLayout, { generateMetadata as metadataRestaurante, generateStaticParams } from "./layout";
import ImagemPreviaProduto, { size as tamanhoPreviaProduto } from "./[produto]/opengraph-image";
import ImagemPreviaRestaurante from "./opengraph-image";
import CarregandoProduto from "./[produto]/loading";
import CarregandoCardapio from "./loading";
import ProdutoNaoEncontrado from "./not-found";
import CardapioPage from "./page";

// notFound() do Next interrompe a renderização lançando um erro; aqui o mock
// faz o mesmo para o teste conferir o 404.
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  // Usado pela tela de produto não encontrado para voltar ao cardápio.
  useParams: () => ({ restaurante: "demo" }),
  usePathname: () => "/demo/prato-referencia-28cm",
  // Usado pela mesa no cabeçalho (feat/mesa-garcom); sem ?mesa, nada aparece.
  useSearchParams: () => new URLSearchParams(),
}));

// O gerador de PNG real é testado em features/compartilhar (ambiente node). Aqui a rota
// só precisa entregar o desenho certo, que o teste renderiza no DOM para conferir.
vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(public elemento: React.ReactElement, public opcoes: { width: number; height: number }) {}
  },
}));

// O demo tem inglês e espanhol ligados (feat/idiomas) e o jsdom diz que o navegador é en-US:
// fixa o navegador em português para as telas abrirem como o cliente brasileiro as vê.
beforeEach(() => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["pt-BR", "pt"]);
  sessionStorage.clear();
});

// A semente só cria o demo; o segundo restaurante (tema escuro, sem link de avaliação) é do teste.
beforeAll(semearRestauranteExtra);
afterAll(removerRestauranteExtra);

/** Params no formato do Next 16 (Promise). */
function params<T>(valor: T): Promise<T> {
  return Promise.resolve(valor);
}

describe("layout /[restaurante]", () => {
  it("pré-gera os restaurantes publicados: o demo da semente e o de teste", async () => {
    const rotas = await generateStaticParams();
    expect(rotas.map(({ restaurante }) => restaurante).sort()).toEqual(["casa-noturna", "demo"]);
  });

  it("aplica o tema e mostra o QR de avaliação clicável", async () => {
    render(await RestauranteLayout({ params: params({ restaurante: "demo" }), children: <p>filho</p> }));

    expect(screen.getByTestId("tema-restaurante").style.getPropertyValue("--marca-primaria")).toBe("#ff5a1f");
    expect(screen.getByRole("link", { name: "Restaurante Demonstração (exemplo)" })).toHaveAttribute("href", "/demo");
    expect(screen.getByRole("contentinfo")).toContainElement(screen.getByRole("link", { name: "Privacidade e uso de dados" }));
    expect(screen.getByRole("link", { name: "Privacidade e uso de dados" })).toHaveAttribute("href", "/privacidade");
    const qr = screen.getByRole("button", { name: "Avalie no Google" });
    expect(qr.querySelector("svg")).toBeInTheDocument();
    fireEvent.click(qr);
    const link = screen.getByRole("link", { name: /Abrir avaliação no Google/, hidden: true });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("filho")).toBeInTheDocument();
  });

  it("restaurante sem link de avaliação não tem QR e usa o próprio tema", async () => {
    render(await RestauranteLayout({ params: params({ restaurante: RESTAURANTE_EXTRA.slug }), children: null }));
    expect(screen.getByTestId("tema-restaurante").style.getPropertyValue("--marca-fundo")).toBe("#1c1917");
    expect(screen.queryByRole("button", { name: /Avalie no Google/ })).not.toBeInTheDocument();
  });

  it("slug inexistente → 404", async () => {
    await expect(RestauranteLayout({ params: params({ restaurante: "nao-existe" }), children: null })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });

  it("título com o nome do restaurante", async () => {
    expect(await metadataRestaurante({ params: params({ restaurante: "demo" }) })).toMatchObject({
      title: "Cardápio — Restaurante Demonstração (exemplo)",
      description: "Cardápio de demonstração com pratos em 3D e realidade aumentada.",
      openGraph: { siteName: "Restaurante Demonstração (exemplo)", locale: "pt_BR" },
    });
    // Mesmo título de aba do 404 de produto e do 404 geral.
    expect(await metadataRestaurante({ params: params({ restaurante: "nao-existe" }) })).toEqual({
      title: "Página não encontrada — Cardápio 3D",
    });
  });
});

describe("página /[restaurante]", () => {
  it("mostra as categorias e os produtos do restaurante", async () => {
    render(await CardapioPage({ params: params({ restaurante: RESTAURANTE_EXTRA.slug }) }));
    const nav = screen.getByRole("navigation", { name: "Categorias" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Pratos principais", "Sobremesas"]);
    expect(screen.getByRole("link", { name: /Pudim de leite/ })).toHaveAttribute("href", "/casa-noturna/pudim");
    expect(screen.queryByText(/Abacate/)).not.toBeInTheDocument();
  });

  it("slug inexistente → 404", async () => {
    await expect(CardapioPage({ params: params({ restaurante: "nao-existe" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("página /[restaurante]/[produto]", () => {
  it("pré-gera só os produtos do restaurante pedido", async () => {
    const rotas = await paramsProduto({ params: { restaurante: RESTAURANTE_EXTRA.slug } });
    expect(rotas.map(({ produto }) => produto).sort()).toEqual(["pudim", "risoto-de-cogumelos"]);
  });

  it("produto com modelo mostra o encaixe do visualizador e as medidas", async () => {
    render(await ProdutoPage({ params: params({ restaurante: "demo", produto: "abacate-demonstrativo" }) }));
    expect(screen.getByRole("heading", { level: 1, name: "Abacate (modelo demonstrativo)" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="visualizador-3d"]')).toHaveAttribute("data-glb", "/modelos/demo/abacate.glb");
    expect(screen.getByText("Tamanho real do prato")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/demo#produto-abacate-demonstrativo");
  });

  it("produto sem modelo mostra só a foto", async () => {
    render(await ProdutoPage({ params: params({ restaurante: RESTAURANTE_EXTRA.slug, produto: "pudim" }) }));
    expect(screen.getByRole("img", { name: "Ilustração de uma fatia de pudim" })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="visualizador-3d"]')).not.toBeInTheDocument();
  });

  it("produto inexistente ou de outro restaurante → 404", async () => {
    await expect(ProdutoPage({ params: params({ restaurante: "demo", produto: "nao-existe" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    await expect(ProdutoPage({ params: params({ restaurante: RESTAURANTE_EXTRA.slug, produto: "abacate-demonstrativo" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });

  it("exclui rascunhos da pré-geração e responde 404 na rota", async () => {
    const banco = await obterBanco();
    const [restaurante] = await banco.select().from(restaurantes).where(eq(restaurantes.slug, "demo"));
    const [categoria] = await banco.select().from(categorias).where(eq(categorias.restauranteId, restaurante.id));
    await banco.insert(produtos).values({
      restauranteId: restaurante.id, categoriaId: categoria.id, slug: "rascunho", nome: "Rascunho",
      descricao: "", precoCentavos: 100, fotoUrl: "/foto.png", publicado: false,
    });
    await expect(paramsProduto({ params: { restaurante: restaurante.slug } })).resolves.not.toContainEqual({ produto: "rascunho" });
    await expect(ProdutoPage({ params: params({ restaurante: restaurante.slug, produto: "rascunho" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("restaurante publicado ainda sem produtos não deixa a pré-geração vazia", async () => {
    const banco = await obterBanco();
    const [restaurante] = await banco.insert(restaurantes).values({
      nome: "Casa sem pratos", slug: "casa-sem-pratos", logoUrl: "/marca-restaurante-padrao.svg", publicado: true,
      tema: { primaria: "#b83a0a", secundaria: "#f2b705", fundo: "#fbf8f3", texto: "#221e1a" },
    }).returning();
    try {
      // Cache Components recusa lista vazia no build; "-" nunca é slug válido e dá 404.
      await expect(paramsProduto({ params: { restaurante: "casa-sem-pratos" } })).resolves.toEqual([{ produto: "-" }]);
      await expect(ProdutoPage({ params: params({ restaurante: "casa-sem-pratos", produto: "-" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    } finally {
      await banco.delete(restaurantes).where(eq(restaurantes.id, restaurante.id));
    }
  });

  it("título com produto e restaurante", async () => {
    expect(await metadataProduto({ params: params({ restaurante: "demo", produto: "pao-de-queijo" }) })).toMatchObject({
      title: "Pão de queijo (porção) — Restaurante Demonstração (exemplo)",
      description: "Porção com 6 unidades. Produto sem modelo 3D: aparece só com foto.",
    });
    expect(await metadataProduto({ params: params({ restaurante: "demo", produto: "pudim" }) })).toEqual({});
  });
});

describe("compartilhar o prato", () => {
  it("página do produto tem o botão Compartilhar", async () => {
    render(await ProdutoPage({ params: params({ restaurante: "demo", produto: "pao-de-queijo" }) }));
    expect(screen.getByRole("button", { name: "Compartilhar" })).toBeInTheDocument();
  });

  it("metadados com canônico, Open Graph e cartão grande do X", async () => {
    expect(await metadataProduto({ params: params({ restaurante: "demo", produto: "pao-de-queijo" }) })).toMatchObject({
      alternates: { canonical: "/demo/pao-de-queijo" },
      openGraph: { url: "/demo/pao-de-queijo", siteName: "Restaurante Demonstração (exemplo)" },
      twitter: { card: "summary_large_image" },
    });
    expect(await metadataRestaurante({ params: params({ restaurante: "demo" }) })).toMatchObject({
      alternates: { canonical: "/demo" },
      twitter: { card: "summary_large_image" },
    });
  });

  it("imagem de prévia do prato: foto, nome, preço e restaurante, em 1200×630", async () => {
    const resposta = (await ImagemPreviaProduto({ params: params({ restaurante: "demo", produto: "prato-referencia-28cm" }) })) as unknown as {
      elemento: React.ReactElement; opcoes: object;
    };
    expect(resposta.opcoes).toEqual(tamanhoPreviaProduto);
    const { container } = render(resposta.elemento);
    expect(container).toHaveTextContent("Restaurante Demonstração (exemplo)");
    expect(container).toHaveTextContent(/Prato de referência/);
    expect(container).toHaveTextContent("Veja em 3D na sua mesa");
    expect(container.querySelector("img")?.getAttribute("src")).toContain("data:image/jpeg;base64,");
  });

  it("imagem de prévia do restaurante com o logo", async () => {
    const resposta = (await ImagemPreviaRestaurante({ params: params({ restaurante: RESTAURANTE_EXTRA.slug }) })) as unknown as { elemento: React.ReactElement };
    const { container } = render(resposta.elemento);
    expect(container).toHaveTextContent("Casa Noturna (teste)");
    expect(container).toHaveTextContent("Cardápio digital");
    expect(container.querySelector("img")?.getAttribute("src")).toContain("data:image/jpeg;base64,");
  });

  it("prévia de restaurante ou prato inexistente → 404", async () => {
    await expect(ImagemPreviaRestaurante({ params: params({ restaurante: "nao-existe" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(ImagemPreviaProduto({ params: params({ restaurante: "demo", produto: "pudim" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("loading e not-found de /[restaurante]", () => {
  it("loading do cardápio e do produto mostram esqueletos", () => {
    const { unmount } = render(<CarregandoCardapio />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o cardápio…");
    unmount();
    render(<CarregandoProduto />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o produto…");
  });

  it("produto não encontrado oferece a volta ao cardápio do restaurante", () => {
    render(<ProdutoNaoEncontrado />);
    expect(screen.getByRole("heading", { name: "Produto não encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/demo");
  });
});

describe("QR de avaliação em todas as telas do restaurante (ESCOPO item 7)", () => {
  /** Confere que o QR clicável está no cabeçalho fixo. */
  function conferirQr() {
    const cabecalho = screen.getByTestId("cabecalho-restaurante");
    expect(cabecalho.className).toMatch(/\bsticky\b/);
    expect(cabecalho.className).toMatch(/\btop-0\b/);
    const qr = within(cabecalho).getByRole("button", { name: "Avalie no Google" });
    expect(qr.querySelector("svg")).toBeInTheDocument();
    fireEvent.click(qr);
    const link = within(cabecalho).getByRole("link", { name: /Abrir avaliação no Google/, hidden: true });
    expect(link).toHaveAttribute("href", "https://search.google.com/local/writereview?placeid=EXEMPLO-DEMONSTRACAO");
    expect(link).toHaveAttribute("target", "_blank");
  }

  it("aparece no cardápio", async () => {
    const pagina = await CardapioPage({ params: params({ restaurante: "demo" }) });
    render(await RestauranteLayout({ params: params({ restaurante: "demo" }), children: pagina }));
    expect(screen.getByRole("navigation", { name: "Categorias" })).toBeInTheDocument();
    conferirQr();
  });

  it("aparece na página do produto com modelo 3D (de onde se abre o AR)", async () => {
    const pagina = await ProdutoPage({
      params: params({ restaurante: "demo", produto: "prato-referencia-28cm" }),
    });
    render(await RestauranteLayout({ params: params({ restaurante: "demo" }), children: pagina }));
    expect(document.querySelector('[data-slot="visualizador-3d"]')).toBeInTheDocument();
    conferirQr();
  });

  it("aparece na página de produto não encontrado", async () => {
    render(await RestauranteLayout({ params: params({ restaurante: "demo" }), children: <ProdutoNaoEncontrado /> }));
    conferirQr();
  });
});
