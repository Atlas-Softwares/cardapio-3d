import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { obterDadosPainel } from "../services/dados-iniciais";
import { EntrarView } from "./entrar-view";
import { PainelView } from "./painel-view";
import type { PropsEditorModeloPainel } from "./produtos-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: async () => {},
}));

const usuario = { restauranteSlug: "demo" };

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

/** Simula um editor integrado que devolve um modelo para ser guardado no produto. */
function EditorTeste({ dimensoes, valor, restauranteSlug, onChange }: PropsEditorModeloPainel) {
  return <button type="button" onClick={() => onChange({
    glbUrl: "blob:editor-glb",
    posterUrl: `/modelos/${restauranteSlug}/foto-abacate.svg`,
    dimensoes, origem: "demonstrativo", validacaoEscala: "validada-arquivo", arHabilitado: false,
  })} data-modelo-url={valor?.glbUrl}>{valor ? "Modelo recebido" : "Anexar modelo"}</button>;
}

describe("telas do painel", () => {
  it("renderiza classes de estilo no login e nos controles das três seções", async () => {
    const login = render(<EntrarView />);
    for (const elemento of [
      screen.getByRole("main"), screen.getByRole("heading", { name: "Entrar no painel" }),
      screen.getByLabelText("E-mail"), screen.getByLabelText("Senha"), screen.getByRole("button", { name: "Entrar" }),
    ]) {
      expect(elemento).toHaveAttribute("class", expect.stringMatching(/\S/));
    }
    login.unmount();

    const base = await obterDadosPainel(usuario, "demo");
    render(<PainelView usuario={usuario} base={base} EditorModelo3D={EditorTeste} />);
    for (const elemento of [
      screen.getByRole("main"), screen.getByRole("navigation", { name: "Seções do painel" }),
      screen.getByRole("button", { name: "Identidade" }), screen.getByLabelText("Nome do restaurante"),
      screen.getByRole("button", { name: "Salvar identidade" }),
    ]) {
      expect(elemento).toHaveAttribute("class", expect.stringMatching(/\S/));
    }
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    expect(screen.getByLabelText("Nome da categoria")).toHaveAttribute("class", expect.stringMatching(/\S/));
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    expect(screen.getByLabelText("Foto de capa")).toHaveAttribute("class", expect.stringMatching(/\S/));
    expect(screen.getByLabelText("Categoria")).toHaveAttribute("class", expect.stringMatching(/\S/));
  });

  it("mostra os campos e o erro de autenticação", async () => {
    render(<EntrarView />);
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "admin@demo.example" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "incorreta" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha inválidos.");
  });

  it("atualiza a prévia, alerta de contraste e valida o QR de avaliação", async () => {
    const base = await obterDadosPainel(usuario, "demo");
    render(<PainelView usuario={usuario} base={base} />);
    fireEvent.change(screen.getByLabelText("Nome do restaurante"), { target: { value: "Mesa Verde" } });
    expect(within(screen.getByRole("region", { name: "Prévia do cardápio" })).getByText("Mesa Verde")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: base.restaurante.tema.fundo } });
    expect(screen.getByText(/Contraste baixo/)).toBeInTheDocument();
    const link = screen.getByLabelText("Link de avaliação do Google");
    fireEvent.change(link, { target: { value: "http://g.page/r/exemplo/review" } });
    expect(screen.queryByRole("img", { name: "QR Code de avaliação" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar identidade" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe um link HTTPS");
    fireEvent.change(link, { target: { value: "https://g.page/r/exemplo/review" } });
    expect(await screen.findByRole("img", { name: "QR Code de avaliação" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar identidade" }));
    expect(screen.getByRole("heading", { name: "Mesa Verde" })).toBeInTheDocument();
  });

  it("usa o editor de modelo 3D real no formulário do produto quando nenhum é informado", async () => {
    const base = await obterDadosPainel(usuario, "demo");
    const view = render(<PainelView usuario={usuario} base={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    const slot = view.container.querySelector('[data-slot="editor-modelo-3d"]') as HTMLElement;
    expect(within(slot).getByText("Selecionar arquivo GLB")).toBeInTheDocument();
  });

  it("cria, reordena, edita e exclui uma categoria", async () => {
    const base = await obterDadosPainel(usuario, "demo");
    render(<PainelView usuario={usuario} base={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    const nome = screen.getByLabelText("Nome da categoria");
    const salvar = screen.getByRole("button", { name: "Salvar categoria" });
    fireEvent.change(nome, { target: { value: "Doces" } });
    fireEvent.click(salvar);
    fireEvent.click(screen.getByRole("button", { name: "Subir Doces" }));
    expect(screen.getAllByRole("listitem").at(-2)).toHaveTextContent("Doces");
    fireEvent.click(screen.getByRole("button", { name: "Editar Doces" }));
    fireEvent.change(nome, { target: { value: "Sobremesas" } });
    fireEvent.click(salvar);
    fireEvent.click(screen.getByRole("button", { name: "Excluir Sobremesas" }));
    expect(screen.queryByText("Sobremesas")).not.toBeInTheDocument();
  });

  it("cadastra produto com foto e dimensões e devolve o modelo ao reabrir o editor", async () => {
    const lerBlob = vi.fn(async () => ({ ok: true, blob: async () => new Blob(["modelo de teste"]) }));
    vi.stubGlobal("fetch", lerBlob);
    const base = await obterDadosPainel(usuario, "demo");
    const view = render(<PainelView usuario={usuario} base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    expect(view.container.querySelector('[data-slot="editor-modelo-3d"]')).toBeInTheDocument();
    const valores = [
      ["Nome do produto", "Salada"], ["Descrição", "Salada da casa"], ["Preço (R$)", "12.90"],
      ["Categoria", base.categorias[0].slug], ["Largura (cm)", "20"], ["Profundidade (cm)", "18"], ["Altura (cm)", "4.5"],
    ];
    for (const [rotulo, value] of valores) fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    fireEvent.change(screen.getByLabelText("Foto de capa"), {
      target: { files: [new File(["arquivo de teste"], "capa.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Anexar modelo" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    fireEvent.click(await screen.findByRole("button", { name: "Editar Salada" }));
    expect(lerBlob).toHaveBeenCalledWith("blob:editor-glb");
    expect(screen.getByRole("button", { name: "Modelo recebido" })).toHaveAttribute("data-modelo-url", expect.stringMatching(/^blob:teste-/));
    expect(localStorage.getItem("cardapio3d:painel:v1:demo")).not.toContain("blob:");
    expect(screen.getByLabelText("Altura (cm)")).toHaveValue(4.5);
    expect(screen.getByRole("img", { name: "Salada" })).toHaveAttribute("src", expect.stringContaining("blob:"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir Salada" }));
    expect(screen.queryByRole("button", { name: "Editar Salada" })).not.toBeInTheDocument();
  });
});
