import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BotaoCompartilhar } from "@/features/compartilhar/views/botao-compartilhar";
import type { IdiomaExtra } from "@/features/idiomas/models/idiomas";
import { ProvedorIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import { MesaNoCardapio } from "@/features/mesa-garcom/views/mesa-no-cardapio";
import { setUrl } from "@/test/navigation-mock";

import { hojeNoBrasil } from "../models/disponibilidade";
import type { Produto } from "../models/produto";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO } from "../services/dados-demo";
import { montarCardapio, traduzirSecoes } from "../view-models/cardapio-view-model";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { AvisoCarregando } from "./aviso-carregando";
import { AvisoEsgotado } from "./aviso-esgotado";
import { BuscaSemResultado } from "./busca-sem-resultado";
import { CardapioView } from "./cardapio-view";
import { ProdutoView } from "./produto-view";

const acoes = vi.hoisted(() => ({
  consultarMesa: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => true),
  enviarChamado: vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({ tipo: "enviado" })),
}));
vi.mock("@/features/mesa-garcom/services/acoes-chamados", () => acoes);

/** Busca um produto da demo pelo id (falha o teste se não existir). */
function produtoDemo(id: string): Produto {
  const produto = PRODUTOS_DEMO.find((p) => p.id === id);
  if (!produto) throw new Error(`produto ${id} não existe`);
  return produto;
}

/** Renderiza dentro do provedor, abrindo a página com ?lang. */
function noIdioma(lang: "pt" | IdiomaExtra, conteudo: ReactNode, habilitados: IdiomaExtra[] = ["en", "es"]) {
  window.history.replaceState(null, "", `/demo?lang=${lang}`);
  return render(<ProvedorIdioma habilitados={habilitados}>{conteudo}</ProvedorIdioma>);
}

beforeEach(() => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["pt-BR"]);
  sessionStorage.clear();
  setUrl("/demo");
});

afterEach(() => vi.restoreAllMocks());

describe("traduzirSecoes", () => {
  const secoes = montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO);

  it("em português devolve as seções como estão", () => {
    expect(traduzirSecoes(secoes, "pt")).toEqual(secoes);
  });

  it("traduz categoria, nome e descrição; sem tradução fica o português", () => {
    const [, entradas] = traduzirSecoes(secoes, "es");
    expect(entradas.nome).toBe("Entrantes");
    const pao = entradas.produtos.find((p) => p.id === "demo-pao-de-queijo")!;
    expect(pao.nome).toBe("Pan de queso (porción)");
    expect(pao.descricao).toBe(produtoDemo("demo-pao-de-queijo").descricao);
  });
});

describe("cardápio em inglês", () => {
  const secoes = montarCardapio("demo", CATEGORIAS_DEMO, PRODUTOS_DEMO);

  it("textos fixos, categorias, pratos e dietas no idioma; lang no conteúdo", () => {
    const { container } = noIdioma("en", <CardapioView nomeRestaurante="Demo" secoes={secoes} />);
    expect(screen.getByRole("heading", { level: 1, name: "Menu — Demo" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search dishes or drinks" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Starters" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Avocado \(demo model\)/ })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Diets" })).getByRole("button", { name: "Vegan" })).toBeInTheDocument();
    expect(container.querySelector("[lang='en']")).not.toBeNull();
  });

  it("a busca encontra pelo nome traduzido e anuncia no idioma", () => {
    noIdioma("en", <CardapioView nomeRestaurante="Demo" secoes={secoes} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "orange" } });
    expect(screen.getByRole("link", { name: /Orange juice/ })).toBeInTheDocument();
    expect(screen.getByText("1 item found")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xyz" } });
    expect(screen.getByText("No dishes matching “xyz”")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See full menu" })).toBeInTheDocument();
  });

  it("o estado vazio com busca e dietas cita as duas causas em cada idioma", () => {
    const { unmount } = noIdioma("en", <BuscaSemResultado busca="suco" comDietas aoVerTudo={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "No dishes matching “suco” for the selected diets" })).toBeInTheDocument();
    expect(screen.getByText("Check the spelling, change the filters or see the full menu.")).toBeInTheDocument();
    unmount();
    const espanhol = noIdioma("es", <BuscaSemResultado busca="suco" comDietas aoVerTudo={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Ningún plato con “suco” en las dietas seleccionadas" })).toBeInTheDocument();
    expect(screen.getByText("Revisa la escritura, cambia los filtros o mira el menú completo.")).toBeInTheDocument();
    espanhol.unmount();
    // Só dietas, sem texto na busca: o título de antes.
    noIdioma("pt", <BuscaSemResultado busca="" comDietas aoVerTudo={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Nenhum prato para as dietas selecionadas" })).toBeInTheDocument();
    expect(screen.getByText("Altere os filtros ou veja o cardápio completo.")).toBeInTheDocument();
  });

  it("destaques e selo de esgotado também mudam de idioma", () => {
    const hoje = hojeNoBrasil();
    const comDia = PRODUTOS_DEMO.map((p) => p.id === "demo-suco" ? { ...p, destaque: true }
      : p.id === "demo-pao-de-queijo" ? { ...p, esgotadoEm: hoje } : p);
    noIdioma("en", <CardapioView nomeRestaurante="Demo" secoes={montarCardapio("demo", CATEGORIAS_DEMO, comDia)} />);
    expect(screen.getByRole("heading", { name: "Featured" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Brazilian cheese bread.*Sold out today/ })).toBeInTheDocument();
  });

  it("cardápio vazio mostra o aviso no idioma", () => {
    noIdioma("es", <CardapioView nomeRestaurante="Demo" secoes={[]} />);
    expect(screen.getByText(/^Menú en preparación/)).toBeInTheDocument();
  });
});

describe("página do prato em espanhol", () => {
  it("nome, descrição, medidas, dietas, alergênicos e 3D no idioma", () => {
    noIdioma("es", <ProdutoView produto={montarDetalheProduto("demo", produtoDemo("demo-abacate"))} />);
    expect(screen.getByRole("heading", { level: 1, name: "Aguacate (modelo de demostración)" })).toBeInTheDocument();
    expect(screen.getByText(/^Modelo 3D de demostración de un aguacate/)).toBeInTheDocument();
    expect(screen.getByText("Ancho")).toBeInTheDocument();
    expect(screen.getByText("Vegano, Vegetariano, Sin gluten, Sin lactosa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver al menú" })).toHaveTextContent("Menú");
    expect(screen.getByRole("button", { name: /Ver en mi mesa/ })).toBeInTheDocument();
  });

  it("sem descrição traduzida, mostra a descrição em português", () => {
    noIdioma("en", <ProdutoView produto={montarDetalheProduto("demo", produtoDemo("demo-pao-de-queijo"))} />);
    expect(screen.getByRole("heading", { level: 1, name: "Brazilian cheese bread (portion)" })).toBeInTheDocument();
    expect(screen.getByText(produtoDemo("demo-pao-de-queijo").descricao)).toBeInTheDocument();
    expect(screen.getByText("Milk, Egg")).toBeInTheDocument();
  });

  it("aviso de esgotado e status de carregamento no idioma", () => {
    noIdioma("es", <><AvisoEsgotado esgotadoEm={hojeNoBrasil()} /><AvisoCarregando alvo="produto" /></>);
    expect(screen.getByText("Agotado hoy.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando el plato…");
  });

  it("status de carregamento do cardápio", () => {
    noIdioma("en", <AvisoCarregando alvo="cardapio" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the menu…");
  });
});

describe("cabeçalho e ações em inglês", () => {
  it("compartilhar e copiar o link", async () => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true, writable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn(async () => {}) }, configurable: true, writable: true });
    noIdioma("en", <BotaoCompartilhar dados={{ titulo: "Pudim", texto: "Pudim", caminho: "/demo/pudim" }} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share" })); });
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
  });

  it("mesa, botão do garçom, folha e aviso de envio", async () => {
    setUrl("/demo", "mesa=4");
    noIdioma("en", <MesaNoCardapio slug="demo" />);
    expect(await screen.findByText("Table 4")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Call waiter" }));
    expect(screen.getByRole("heading", { name: "Service for table 4", hidden: true })).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Call the waiter", hidden: true })); });
    expect(screen.getByText("The staff has been notified.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Wait \d+s to call the waiter again$/ })).toBeInTheDocument();
  });

  it("erro ao chamar aparece no idioma", async () => {
    acoes.enviarChamado.mockRejectedValueOnce(new Error("rede"));
    setUrl("/demo", "mesa=4");
    noIdioma("es", <MesaNoCardapio slug="demo" />);
    fireEvent.click(await screen.findByRole("button", { name: "Llamar al mesero" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Pedir la cuenta", hidden: true })); });
    expect(screen.getByText("No se pudo enviar. Inténtalo de nuevo.")).toBeInTheDocument();
  });

  it("mesa sem chamados avisa no idioma", async () => {
    acoes.enviarChamado.mockResolvedValueOnce({ tipo: "indisponivel" });
    setUrl("/demo", "mesa=4");
    noIdioma("en", <MesaNoCardapio slug="demo" />);
    fireEvent.click(await screen.findByRole("button", { name: "Call waiter" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Call the waiter", hidden: true })); });
    expect(screen.getAllByText("Requests are unavailable for this table.").length).toBeGreaterThan(0);
  });
});
