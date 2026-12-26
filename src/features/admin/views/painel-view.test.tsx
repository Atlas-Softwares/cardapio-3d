import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import { guardarArquivo } from "@/features/admin-modelo-3d/services/arquivos-sessao";
import type { DadosPainel } from "../models/painel";
import { consultarChamados } from "@/features/mesa-garcom/services/acoes-chamados";
import { editarPainel } from "../services/acoes-painel";
import { sairDoPainel } from "../services/acoes-sessao";
import { EntrarView } from "./entrar-view";
import { PainelView } from "./painel-view";
import type { PropsEditorModeloPainel, PropsTesteModeloPainel } from "./produtos-view";

vi.mock("../services/acoes-sessao", () => ({
  entrarNoPainel: async () => "E-mail ou senha inválidos.",
  sairDoPainel: vi.fn(async () => {}),
}));
vi.mock("../services/acoes-painel", () => ({ editarPainel: vi.fn() }));
vi.mock("@/features/mesa-garcom/services/acoes-chamados", () => ({
  consultarChamados: vi.fn(), configurarMesas: vi.fn(), concluirChamado: vi.fn(),
}));

const base: DadosPainel = {
  restaurante: { slug: "demo", nome: "Casa de teste", logo: "", tema: TEMA_PADRAO },
  categorias: [
    { id: "pratos-id", slug: "pratos", restauranteSlug: "demo", nome: "Pratos", ordem: 1 },
    { id: "bebidas-id", slug: "bebidas", restauranteSlug: "demo", nome: "Bebidas", ordem: 2 },
  ],
  produtos: [],
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(editarPainel).mockReset();
  vi.mocked(consultarChamados).mockResolvedValue({ configuracao: { quantidade: 12, habilitado: true }, chamados: [] });
});
afterEach(() => vi.restoreAllMocks());

/** Simula um editor integrado que devolve um modelo para ser guardado no produto. */
function EditorTeste({ dimensoes, valor, restauranteSlug, onChange }: PropsEditorModeloPainel) {
  return <button type="button" onClick={() => onChange({
    glbUrl: guardarArquivo(restauranteSlug, new File(["GLB de teste"], "modelo.glb"), dimensoes),
    posterUrl: `/modelos/${restauranteSlug}/foto-abacate.svg`,
    dimensoes, origem: "demonstrativo", validacaoEscala: "validada-arquivo", arHabilitado: false,
  })} data-modelo-url={valor?.glbUrl}>{valor ? "Modelo recebido" : "Anexar modelo"}</button>;
}

/** Simula a etapa 4: mostra se o produto está salvo e registra o "Sim, bateu". */
function TesteCelular({ publicado, valor, onChange }: PropsTesteModeloPainel) {
  return <button type="button" data-publicado={publicado} disabled={!valor}
    onClick={() => valor && onChange({ ...valor, validacaoEscala: "validada-aparelho" })}>Bateu</button>;
}

/**
 * Espera o foco chegar ao elemento.
 * O foco depois de salvar vem de um useEffect (efeito passivo), que roda depois do commit.
 * Com a máquina carregada, o agendador do React cede a vez entre o commit e o efeito
 * (fatia de 5 ms): o findBy* já achou o texto, mas o foco ainda não mudou. Foi a falha
 * rápida (82 ms) da suíte inteira; reproduzida com um render artificialmente lento.
 */
async function esperarFoco(elemento: HTMLElement) {
  await waitFor(() => expect(elemento).toHaveFocus());
}

/** Responde ao diálogo de confirmação de exclusão aberto agora. */
async function responderConfirmacao(botao: "Cancelar" | RegExp) {
  const dialogo = await screen.findByRole("dialog");
  fireEvent.click(within(dialogo).getByRole("button", { name: botao }));
}

describe("telas do painel", () => {
  it("bloqueia o envio de Sair com rascunho até a confirmação", async () => {
    const confirmar = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do produto" }), { target: { value: "Rascunho" } });
    const formulario = screen.getAllByRole("button", { name: "Sair" })[0].closest("form")!;

    expect(fireEvent.submit(formulario)).toBe(false);
    expect(sairDoPainel).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Nome do produto" })).toHaveValue("Rascunho");
    fireEvent.submit(formulario);
    await waitFor(() => expect(sairDoPainel).toHaveBeenCalledOnce());
    expect(confirmar).toHaveBeenCalledTimes(2);
  });

  it("mantém o cadastro ao trocar de seção e pede confirmação para descartá-lo", () => {
    const confirmar = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do produto" }), { target: { value: "Rascunho" } });
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    expect(screen.getByRole("textbox", { name: "Nome do produto" })).toHaveValue("Rascunho");
    expect(confirmar).not.toHaveBeenCalled();
    const antesDeSair = new Event("beforeunload", { cancelable: true });
    expect(window.dispatchEvent(antesDeSair)).toBe(false);

    const voltar = screen.getByRole("button", { name: "Voltar aos produtos" });
    fireEvent.click(voltar);
    expect(screen.getByRole("textbox", { name: "Nome do produto" })).toHaveValue("Rascunho");
    fireEvent.click(voltar);
    expect(screen.getByRole("button", { name: "Novo produto" })).toBeInTheDocument();
    expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
  });

  it("renderiza classes de estilo no login e nos controles das três seções", () => {
    const login = render(<EntrarView />);
    for (const elemento of [
      screen.getByRole("main"), screen.getByRole("heading", { name: "Entrar no painel" }),
      screen.getByLabelText("E-mail"), screen.getByLabelText("Senha"), screen.getByRole("button", { name: "Entrar" }),
    ]) {
      expect(elemento).toHaveAttribute("class", expect.stringMatching(/\S/));
    }
    login.unmount();

    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    expect(screen.getByRole("main")).toHaveAttribute("data-marca", "painel");
    // Produtos abre primeiro; a antiga "Identidade" agora é "Aparência do cardápio".
    expect(screen.getByRole("button", { name: "Produtos" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Aparência do cardápio" }));
    for (const elemento of [
      screen.getByRole("main"), screen.getByRole("navigation", { name: "Seções do painel" }),
      screen.getByRole("button", { name: "Aparência do cardápio" }), screen.getByLabelText("Nome do restaurante"),
      screen.getByRole("button", { name: "Salvar aparência" }),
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
    localStorage.setItem("cardapio3d:painel:v1:demo", "dados antigos");
    localStorage.setItem("outra-feature", "preservar");
    render(<EntrarView />);
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "admin@demo.example" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "incorreta" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("E-mail ou senha inválidos.")).toHaveAttribute("role", "alert");
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Senha")).toHaveAttribute("autocomplete", "current-password");
    for (const rotulo of ["E-mail", "Senha"]) {
      expect(screen.getByLabelText(rotulo)).toBeInvalid();
      expect(screen.getByLabelText(rotulo)).toHaveAccessibleDescription(/E-mail ou senha inválidos/);
    }
    expect(screen.getByLabelText("E-mail")).toHaveValue("admin@demo.example");
    expect(screen.getByLabelText("Senha")).toHaveValue("");
    expect(localStorage.getItem("cardapio3d:painel:v1:demo")).toBeNull();
    expect(localStorage.getItem("outra-feature")).toBe("preservar");
  });

  it("atualiza a prévia, alerta de contraste e valida o QR de avaliação", async () => {
    vi.mocked(editarPainel).mockResolvedValueOnce({ erro: "Informe um link HTTPS de avaliação do Google." })
      .mockResolvedValueOnce({ dados: { ...base, restaurante: { ...base.restaurante, nome: "Mesa Verde" } } });
    render(<PainelView base={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Aparência do cardápio" }));
    fireEvent.change(screen.getByLabelText("Nome do restaurante"), { target: { value: "Mesa Verde" } });
    expect(within(screen.getByRole("region", { name: "Prévia do cardápio" })).getByText("Mesa Verde")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: base.restaurante.tema.fundo } });
    expect(screen.getByText(/Contraste baixo/)).toBeInTheDocument();
    const link = screen.getByLabelText("Link de avaliação do Google");
    fireEvent.change(link, { target: { value: "http://g.page/r/exemplo/review" } });
    expect(screen.queryByRole("img", { name: "QR Code de avaliação" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar aparência" }));
    expect(await screen.findByText("Informe um link HTTPS de avaliação do Google.")).toHaveAttribute("role", "alert");
    expect(link).toHaveAccessibleDescription(/Informe um link HTTPS de avaliação do Google/);
    fireEvent.change(link, { target: { value: "https://g.page/r/exemplo/review" } });
    expect(await screen.findByRole("img", { name: "QR Code de avaliação" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar aparência" }));
    expect(await screen.findByRole("heading", { name: "Mesa Verde" })).toBeInTheDocument();
  });

  it("leva à página imprimível do QR das mesas do restaurante ativo", () => {
    render(<PainelView base={base} />);
    expect(screen.getByRole("link", { name: "QR das mesas" })).toHaveAttribute("href", "/painel/qr-mesas?restaurante=demo");
  });

  it("carrega o editor 3D e o teste no celular reais ao chegar às respectivas etapas", async () => {
    const view = render(<PainelView base={{ ...base, produtos: [{
      id: "salada", slug: "salada", restauranteSlug: "demo", categoriaSlug: "pratos",
      nome: "Salada", descricao: "Salada da casa", precoCentavos: 1290,
      foto: { url: "/arquivos/foto.webp", descricao: "Salada", ilustrativa: false },
      dimensoes: { larguraCm: 20, profundidadeCm: 18, alturaCm: 4.5 },
    }] }} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Salada" }));
    const slot = view.container.querySelector('[data-slot="editor-modelo-3d"]') as HTMLElement;
    expect(slot).toBeEmptyDOMElement();
    expect(screen.queryByText("Teste com um prato de verdade")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Modelo 3D" }));
    // O guia de escanear também cita o texto; basta haver o campo de envio.
    expect((await within(slot).findAllByText("Selecionar arquivo GLB")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Teste com um prato de verdade")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Testar no celular" }));
    expect(await screen.findByRole("heading", { name: "Teste com um prato de verdade" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Sim, bateu" })).toBeDisabled();
  });

  it("cria, reordena, edita e exclui uma categoria", async () => {
    const [pratos, bebidas] = base.categorias;
    const doces = { id: "doces-id", restauranteSlug: "demo", slug: "doces", nome: "Doces", ordem: 3 };
    vi.mocked(editarPainel)
      .mockResolvedValueOnce({ dados: { ...base, categorias: [pratos, bebidas, doces] } })
      .mockResolvedValueOnce({ dados: { ...base, categorias: [pratos, { ...doces, ordem: 2 }, { ...bebidas, ordem: 3 }] } })
      .mockResolvedValueOnce({ dados: { ...base, categorias: [...base.categorias, { ...doces, nome: "Sobremesas" }] } })
      .mockResolvedValueOnce({ dados: base });
    render(<PainelView base={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    const nome = screen.getByLabelText("Nome da categoria");
    const salvar = screen.getByRole("button", { name: "Salvar categoria" });
    fireEvent.change(nome, { target: { value: "Doces" } });
    fireEvent.click(salvar);
    fireEvent.click(await screen.findByRole("button", { name: "Subir Doces" }));
    await waitFor(() => expect(screen.getAllByRole("listitem").at(-2)).toHaveTextContent("Doces"));
    fireEvent.click(screen.getByRole("button", { name: "Editar Doces" }));
    expect(nome).toHaveFocus();
    fireEvent.change(nome, { target: { value: "Sobremesas" } });
    fireEvent.click(salvar);
    const excluir = await screen.findByRole("button", { name: "Excluir Sobremesas" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(excluir);
    const dialogo = await screen.findByRole("dialog", { name: "Excluir a categoria “Sobremesas”?" });
    expect(dialogo).toHaveAccessibleDescription("Ela sai do cardápio na hora. Não dá para desfazer.");
    expect(within(dialogo).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await responderConfirmacao("Cancelar");
    expect(editarPainel).toHaveBeenCalledTimes(3);
    fireEvent.click(excluir);
    await responderConfirmacao(/Excluir categoria/);
    expect(await screen.findByText("Categoria excluída.")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Categorias", level: 2 })).toHaveFocus();
    expect(editarPainel).toHaveBeenLastCalledWith("demo", { tipo: "excluir-categoria", id: doces.id });
  });

  it("associa o erro de nome ao campo da categoria", async () => {
    vi.mocked(editarPainel).mockResolvedValueOnce({ erro: "Já existe uma categoria com esse nome." });
    render(<PainelView base={base} />);
    fireEvent.click(screen.getByRole("button", { name: "Categorias" }));
    const nome = screen.getByLabelText("Nome da categoria");
    fireEvent.change(nome, { target: { value: "Pratos" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar categoria" }));
    expect(await screen.findByText("Já existe uma categoria com esse nome.")).toHaveAttribute("role", "alert");
    expect(nome).toBeInvalid();
    expect(nome).toHaveAccessibleDescription("Já existe uma categoria com esse nome.");
  });

  it("no celular, “Tirar foto agora” abre a câmera e vale como capa; a galeria continua no outro campo", () => {
    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    const galeria = screen.getByLabelText("Foto de capa");
    expect(galeria).not.toHaveAttribute("capture");
    expect(galeria).toBeRequired();
    const camera = screen.getByLabelText("Tirar foto agora");
    expect(camera).toHaveAttribute("capture", "environment");
    expect(camera).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    fireEvent.change(camera, { target: { files: [new File(["foto"], "camera.jpg", { type: "image/jpeg" })] } });
    // A foto tirada na hora preenche a capa: o campo da galeria deixa de ser obrigatório.
    expect(galeria).not.toBeRequired();
  });

  it("envia a foto e o GLB e usa o status do modelo devolvido pelo servidor", async () => {
    const foto = { url: "/arquivos/foto.webp", descricao: "Salada", ilustrativa: false };
    const dimensoes = { larguraCm: 20, profundidadeCm: 18, alturaCm: 4.5 };
    vi.mocked(editarPainel).mockResolvedValueOnce({ dados: { ...base, produtos: [{
      id: "salada-id", slug: "salada", restauranteSlug: "demo", categoriaSlug: "pratos",
      nome: "Salada", descricao: "Salada da casa", precoCentavos: 1290, foto, dimensoes,
      modelo: { glbUrl: "/arquivos/modelo.glb", posterUrl: foto.url, dimensoes,
        validacaoEscala: "reprovada", arHabilitado: false, origem: "restaurante",
        // Medidas lidas pelo servidor: arquivo exportado em centímetros (100 vezes maior).
        medidasArquivo: { larguraCm: 2000, profundidadeCm: 1800, alturaCm: 450 }, pratoDaFoto: true },
    }] } }).mockResolvedValueOnce({ dados: base });
    const view = render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Produtos" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    expect(view.container.querySelector('[data-slot="editor-modelo-3d"]')).toBeInTheDocument();
    // Etapa 1: foto e dados. O cadastro só avança com os campos preenchidos.
    for (const [rotulo, value] of [
      ["Nome do produto", "Salada"], ["Descrição", "Salada da casa"], ["Preço (R$)", "12.90"], ["Categoria", base.categorias[0].slug],
    ]) fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    expect(screen.getByRole("button", { name: "Foto e dados" })).toHaveAttribute("aria-current", "step");
    fireEvent.change(screen.getByLabelText("Foto de capa"), {
      target: { files: [new File(["arquivo de teste"], "capa.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    // Etapa 2: medidas; zero não passa.
    expect(screen.getByRole("button", { name: "Medidas do prato" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("button", { name: "Foto e dados (feita)" })).toBeInTheDocument();
    for (const [rotulo, value] of [["Largura do prato (cm)", "20"], ["Profundidade (cm)", "18"], ["Altura (cm)", "4.5"]]) {
      fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: /Continuar: modelo 3D/ }));
    // Etapa 3: o editor 3D, sem um segundo título "Modelo 3D" do formulário.
    expect(screen.getByRole("button", { name: "Modelo 3D" })).toHaveAttribute("aria-current", "step");
    expect(screen.queryByRole("heading", { name: "Modelo 3D" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Anexar modelo" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    expect(await screen.findByText("Revise a escala")).toHaveClass("bg-status-atencao-fundo", "text-status-atencao-texto");
    // Divergência acima de 10%: a linha do produto explica a medida e sugere conferir a unidade.
    expect(screen.getByText(/^O arquivo 3D mede 2\.000 cm de largura e o cadastro diz 20 cm \(diferença de 9\.900%\)/))
      .toBeInTheDocument();
    // Modelo criado a partir de uma foto: a linha diz que o 3D é aproximado.
    expect(screen.getByText("3D aproximado, criado a partir de uma foto")).toBeInTheDocument();
    await esperarFoco(screen.getByRole("heading", { name: "Produtos", level: 2 }));
    expect(screen.getByText("1 precisa de atenção")).toBeInTheDocument();
    expect(screen.getByText("Pratos · R$ 12,90")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Editar Salada" }));
    expect(editarPainel).toHaveBeenCalledWith("demo", expect.objectContaining({
      tipo: "produto", foto: expect.objectContaining({ name: "capa.png" }),
      modelo: expect.objectContaining({ glb: expect.objectContaining({ name: "modelo.glb" }) }),
    }));
    expect(screen.getByRole("img", { name: "Salada" })).toHaveAttribute("src", "/arquivos/foto.webp");
    expect(screen.getByLabelText("Altura (cm)")).toHaveValue(4.5);
    fireEvent.click(screen.getByRole("button", { name: "Modelo 3D" }));
    expect(screen.getByRole("button", { name: "Modelo recebido" })).toHaveAttribute("data-modelo-url", "/arquivos/modelo.glb");
    expect(localStorage.getItem("cardapio3d:painel:v1:demo")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar aos produtos" }));
    expect(screen.getByRole("heading", { name: "Produtos", level: 2 })).toHaveFocus();
    expect(document.querySelector("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Excluir Salada" }));
    const dialogo = await screen.findByRole("dialog", { name: "Excluir “Salada”?" });
    expect(dialogo).toHaveClass("movimento-dialogo");
    expect(dialogo).toHaveAccessibleDescription(
      "Ele sai do cardápio na hora, junto com a foto e o modelo 3D. Não dá para desfazer.",
    );
    await responderConfirmacao("Cancelar");
    expect(editarPainel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Excluir Salada" }));
    await responderConfirmacao(/Excluir prato/);
    expect(await screen.findByText("Produto excluído.")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Produtos", level: 2 })).toHaveFocus();
  });

  it("salva um produto novo e reabre direto no teste do celular, com a versão do servidor", async () => {
    const dimensoes = { larguraCm: 20, profundidadeCm: 18, alturaCm: 4.5 };
    const foto = { url: "/arquivos/foto.webp", descricao: "Salada", ilustrativa: false };
    const salvo = {
      id: "salada-id", slug: "salada", restauranteSlug: "demo", categoriaSlug: "pratos",
      nome: "Salada", descricao: "Salada da casa", precoCentavos: 1290, foto, dimensoes,
      modelo: { glbUrl: "/arquivos/modelo.glb", posterUrl: foto.url, dimensoes,
        validacaoEscala: "validada-arquivo" as const, arHabilitado: true, origem: "restaurante" as const },
    };
    vi.mocked(editarPainel).mockResolvedValueOnce({ dados: { ...base, produtos: [salvo] } })
      .mockResolvedValueOnce({ dados: { ...base, produtos: [{ ...salvo, modelo: { ...salvo.modelo, validacaoEscala: "validada-aparelho" } }] } });
    render(<PainelView base={base} EditorModelo3D={EditorTeste} TesteModelo3D={TesteCelular} />);
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    for (const [rotulo, value] of [
      ["Nome do produto", "Salada"], ["Descrição", "Salada da casa"], ["Preço (R$)", "12.90"], ["Categoria", "pratos"],
    ]) fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    fireEvent.change(screen.getByLabelText("Foto de capa"), {
      target: { files: [new File(["arquivo de teste"], "capa.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuar: medidas/ }));
    for (const [rotulo, value] of [["Largura do prato (cm)", "20"], ["Profundidade (cm)", "18"], ["Altura (cm)", "4.5"]]) {
      fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: /Continuar: modelo 3D/ }));
    fireEvent.click(screen.getByRole("button", { name: "Anexar modelo" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar e testar no celular" }));

    // Reabre o produto salvo na etapa 4, já com a página pública.
    expect(await screen.findByText("Produto salvo. Agora teste no celular.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Salada" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Testar no celular" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("button", { name: "Bateu" })).toHaveAttribute("data-publicado", "true");
    // A etapa 4 só fica feita com a confirmação do teste físico.
    fireEvent.click(screen.getByRole("button", { name: "Bateu" }));
    expect(screen.getByRole("button", { name: "Testar no celular (feita)" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    expect(await screen.findByText("Testado no celular")).toBeInTheDocument();
    expect(editarPainel).toHaveBeenLastCalledWith("demo", expect.objectContaining({
      id: "salada-id", modelo: expect.objectContaining({ presente: true, confirmarAparelho: true }),
    }));
  });

  it("retorna aos dados do produto e descreve o erro de categoria", async () => {
    vi.mocked(editarPainel).mockResolvedValueOnce({ erro: "Selecione uma categoria do restaurante." });
    render(<PainelView base={{ ...base, produtos: [{
      id: "salada", slug: "salada", restauranteSlug: "demo", categoriaSlug: "pratos",
      nome: "Salada", descricao: "Salada da casa", precoCentavos: 1290,
      foto: { url: "/arquivos/foto.webp", descricao: "Salada", ilustrativa: false },
      dimensoes: { larguraCm: 20, profundidadeCm: 18, alturaCm: 4.5 },
    }] }} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Salada" }));
    fireEvent.click(screen.getByRole("button", { name: "Medidas do prato" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    expect(await screen.findByText("Selecione uma categoria do restaurante.")).toHaveAttribute("role", "alert");
    await esperarFoco(screen.getByRole("heading", { name: "Foto e dados", level: 3 }));
    const categoria = screen.getByRole("combobox", { name: "Categoria" });
    expect(categoria).toBeInvalid();
    expect(categoria).toHaveAccessibleDescription("Selecione uma categoria do restaurante.");
  });

  it("marca dietas e alergênicos do cadastro, envia a seleção e volta à etapa 1 se houver conflito", async () => {
    vi.mocked(editarPainel).mockResolvedValueOnce({ erro: "Selecione dietas compatíveis com os alergênicos marcados em Contém." });
    render(<PainelView base={{ ...base, produtos: [{
      id: "salada", slug: "salada", restauranteSlug: "demo", categoriaSlug: "pratos",
      nome: "Salada", descricao: "Salada da casa", precoCentavos: 1290, dietas: ["vegano"], alergenos: ["soja"],
      foto: { url: "/arquivos/foto.webp", descricao: "Salada", ilustrativa: false },
      dimensoes: { larguraCm: 20, profundidadeCm: 18, alturaCm: 4.5 },
    }] }} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Salada" }));
    const dietas = screen.getByRole("group", { name: "Dietas" });
    const contem = screen.getByRole("group", { name: "Contém" });
    expect(within(dietas).getAllByRole("checkbox").map((caixa) => caixa.closest("label")?.textContent))
      .toEqual(["Vegano", "Vegetariano", "Sem glúten", "Sem lactose"]);
    expect(within(contem).getAllByRole("checkbox")).toHaveLength(8);
    expect(within(dietas).getByRole("checkbox", { name: "Vegano" })).toBeChecked();
    expect(within(contem).getByRole("checkbox", { name: "Soja" })).toBeChecked();
    expect(within(contem).getByRole("checkbox", { name: "Leite" })).not.toBeChecked();

    fireEvent.click(within(dietas).getByRole("checkbox", { name: "Sem glúten" }));
    fireEvent.click(within(contem).getByRole("checkbox", { name: "Soja" }));
    fireEvent.click(within(contem).getByRole("checkbox", { name: "Glúten" }));
    fireEvent.click(screen.getByRole("button", { name: "Medidas do prato" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));

    expect(await screen.findByText("Selecione dietas compatíveis com os alergênicos marcados em Contém.")).toHaveAttribute("role", "alert");
    await esperarFoco(screen.getByRole("heading", { name: "Foto e dados", level: 3 }));
    expect(editarPainel).toHaveBeenCalledWith("demo", expect.objectContaining({
      valor: expect.objectContaining({ dietas: ["vegano", "sem-gluten"], alergenos: ["gluten"] }),
    }));
  });

  it("leva da tabela de tamanho de volta às medidas com “Corrigir as medidas”", () => {
    /** Editor que só expõe a ação de corrigir. */
    function EditorCorrigir({ aoCorrigirMedidas }: PropsEditorModeloPainel) {
      return <button type="button" onClick={aoCorrigirMedidas}>Corrigir</button>;
    }
    render(<PainelView base={base} EditorModelo3D={EditorCorrigir} />);
    fireEvent.click(screen.getByRole("button", { name: "Novo produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Modelo 3D" }));
    // O caminho tem campos vazios: a navegação para na primeira etapa com problema.
    expect(screen.getByRole("button", { name: "Foto e dados" })).toHaveAttribute("aria-current", "step");
    for (const [rotulo, value] of [
      ["Nome do produto", "Salada"], ["Descrição", "Salada da casa"], ["Preço (R$)", "12.90"], ["Categoria", "pratos"],
      ["Largura do prato (cm)", "20"], ["Profundidade (cm)", "18"], ["Altura (cm)", "4.5"],
    ]) fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    fireEvent.change(screen.getByLabelText("Foto de capa"), {
      target: { files: [new File(["arquivo de teste"], "capa.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Modelo 3D" }));
    expect(screen.getByRole("button", { name: "Modelo 3D" })).toHaveAttribute("aria-current", "step");
    fireEvent.click(screen.getByRole("button", { name: "Corrigir" }));
    expect(screen.getByRole("button", { name: "Medidas do prato" })).toHaveAttribute("aria-current", "step");
  });
});

describe("chamados das mesas no painel", () => {
  it("mostra o total de abertos no item do menu e abre a fila na seção Chamados", async () => {
    vi.mocked(consultarChamados).mockResolvedValue({ configuracao: { quantidade: 12, habilitado: true }, chamados: [
      { id: "a", mesa: 3, motivo: "garcom", criado: Date.now() },
      { id: "b", mesa: 8, motivo: "conta", criado: Date.now() },
    ] });
    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    const item = screen.getByRole("button", { name: /^Chamados/ });
    await waitFor(() => expect(item).toHaveAccessibleName("Chamados, 2 abertos"));
    expect(consultarChamados).toHaveBeenCalledWith("demo");
    fireEvent.click(item);
    expect(item).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { level: 2, name: "Chamados" })).toBeInTheDocument();
    expect(screen.getByText("Mesa 3")).toBeInTheDocument();
  });

  it("sem chamados, o item não mostra contador e a falha de leitura é avisada", async () => {
    vi.mocked(consultarChamados).mockRejectedValue(new Error("rede"));
    render(<PainelView base={base} EditorModelo3D={EditorTeste} />);
    fireEvent.click(screen.getByRole("button", { name: "Chamados" }));
    expect(await screen.findByText("Não foi possível carregar os chamados. Tentando novamente.")).toBeInTheDocument();
  });
});

