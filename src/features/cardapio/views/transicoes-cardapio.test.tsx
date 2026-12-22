import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ViewTransitionProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { setUrl } from "@/test/navigation-mock";

import { PRODUTOS_DEMO } from "../services/dados-demo";
import { montarDetalheProduto } from "../view-models/produto-view-model";
import { CardProduto } from "./card-produto";
import { CardapioView } from "./cardapio-view";
import { EsqueletoProduto } from "./esqueletos";
import { ProdutoView } from "./produto-view";
import { CapaEmTransicao, FotoEmTransicao } from "./transicoes-cardapio";

vi.mock("next/link", () => ({
  /** Registra o tipo recebido pelo Link sem encaminhar a prop do Next ao HTML. */
  default({ transitionTypes, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    transitionTypes?: string[];
  }) {
    return <a {...props} data-tipo-transicao={transitionTypes?.join(" ")} />;
  },
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  /** Expõe os nomes e as classes das capturas. O jsdom não anima snapshots. */
  ViewTransition({ name, share, enter, exit, children }: ViewTransitionProps) {
    return <div data-captura={name} data-share={share}
      data-enter={JSON.stringify(enter)} data-exit={JSON.stringify(exit)}>{children}</div>;
  },
}));

/** Foto que aparece no card e no detalhe. */
const foto = { url: "/prato.svg", descricao: "Foto do prato", ilustrativa: false };

describe("transições do cardápio", () => {
  it("iguala nomes com filtros e barra final e distingue restaurantes com o mesmo slug de produto", () => {
    setUrl("/cantina/prato");
    render(<>
      <FotoEmTransicao href="/cantina/prato/?q=arroz&3d=1#produto-prato"><span>Miniatura</span></FotoEmTransicao>
      <CapaEmTransicao><span>Capa</span></CapaEmTransicao>
      <FotoEmTransicao href="/bistro/prato"><span>Outro restaurante</span></FotoEmTransicao>
    </>);
    const miniatura = screen.getByText("Miniatura").parentElement;
    expect(miniatura).toHaveAttribute("data-captura", "foto_cantina_prato");
    expect(screen.getByText("Capa").parentElement).toHaveAttribute("data-captura", "foto_cantina_prato");
    expect(screen.getByText("Outro restaurante").parentElement).toHaveAttribute("data-captura", "foto_bistro_prato");
  });
  it("usa o mesmo nome na miniatura e na capa e preserva os destinos dos links", () => {
    setUrl("/cantina/prato");
    const card = render(<CardProduto produto={{
      id: "1", href: "/cantina/prato", nome: "Prato", descricao: "Descrição", preco: "R$ 10", foto, tem3d: true,
    }} />);
    const link = screen.getByRole("link", { name: /Prato/ });
    expect(link).toHaveAttribute("href", "/cantina/prato");
    expect(link).toHaveAttribute("data-tipo-transicao", "abrir-produto");
    expect(screen.getByText("Disponível em 3D")).toHaveClass("movimento-aparecer");
    const miniatura = screen.getByAltText(foto.descricao).closest("[data-captura]");
    expect(miniatura).toHaveAttribute("data-captura", "foto_cantina_prato");
    expect(miniatura).toHaveAttribute("data-share", "foto-produto");
    card.unmount();

    render(<ProdutoView produto={{
      contextoEvento: { restaurante: "cantina", produto: "prato" },
      nome: "Prato", descricao: "Descrição", preco: "R$ 10", foto, hrefVoltar: "/cantina#pratos", modelo: null,
    }} />);
    expect(screen.getByAltText(foto.descricao).closest("[data-captura]")).toHaveAttribute("data-captura", "foto_cantina_prato");
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/cantina#pratos");
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("data-tipo-transicao", "voltar-cardapio");
  });

  it("define direção e revelação no conteúdo e saída no esqueleto", () => {
    const cardapio = render(<CardapioView nomeRestaurante="Cantina" secoes={[]} />);
    const limite = screen.getByRole("main").parentElement;
    expect(JSON.parse(limite?.dataset.enter ?? "{}")).toEqual({
      "abrir-produto": "abrir-produto", "voltar-cardapio": "voltar-cardapio", default: "revelar-conteudo",
    });
    expect(JSON.parse(limite?.dataset.exit ?? "{}")).toMatchObject({ default: "none" });
    cardapio.unmount();

    render(<EsqueletoProduto />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("main").parentElement).toHaveAttribute("data-exit", '"recolher-esqueleto"');
  });

  it("usa o palco como destino da foto e mantém a barra fora dessa captura", () => {
    const demo = PRODUTOS_DEMO.find(({ id }) => id === "demo-abacate")!;
    setUrl(`/demo/${demo.slug}`);
    render(<ProdutoView produto={montarDetalheProduto("demo", demo)} />);
    const palco = screen.getByRole("group", { name: `${demo.nome} em 3D` });
    const captura = palco.closest("[data-captura]");
    expect(captura).toHaveAttribute("data-captura", `foto_demo_${demo.slug}`);
    const barra = screen.getByRole("button", { name: "Ver na minha mesa" }).closest<HTMLElement>(".movimento-subir");
    expect(barra).toBeInTheDocument();
    expect(captura).not.toContainElement(barra);
  });
});
