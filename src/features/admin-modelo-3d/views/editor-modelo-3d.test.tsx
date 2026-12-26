import { Document, NodeIO } from "@gltf-transform/core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { EditorModelo3D } from "./editor-modelo-3d";

vi.mock("@google/model-viewer", () => ({}));


/** Medidas em X, Z e Y da geometria gerada para os testes. */
const dimensoes = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };

/** GLB v2 real com um triângulo cujos limites são conhecidos. */
let glb: ArrayBuffer;

beforeAll(async () => {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const vertices = doc.createAccessor()
    .setType("VEC3").setBuffer(buffer)
    .setArray(new Float32Array([0, 0, 0, 0.28, 0, 0, 0, 0.025, 0.28]));
  const mesh = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", vertices));
  const cena = doc.createScene().addChild(doc.createNode().setMesh(mesh));
  doc.getRoot().setDefaultScene(cena);
  glb = Uint8Array.from(await new NodeIO().writeBinary(doc)).buffer;
});

/** Simula uma seleção em um input de arquivo. */
function enviar(rotulo: string, arquivo: File) {
  fireEvent.change(screen.getByLabelText(rotulo, { exact: true }), { target: { files: [arquivo] } });
}

/** Repassa o valor atualizado ao editor como faria o formulário do painel. */
function Formulario({ valor, onChange, ...props }: PropsEditorModelo3D) {
  const [modelo, setModelo] = useState(valor);
  return <EditorModelo3D {...props} valor={modelo} onChange={(novo) => {
    setModelo(novo);
    onChange(novo);
  }} />;
}

it("confere o tamanho em linguagem simples, recolhe os detalhes técnicos e abre a prévia", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  expect(screen.getByRole("switch")).toBeDisabled();
  expect(screen.getByText(/Sem modelo, o prato fica no cardápio só com a foto/)).toBeVisible();
  expect(screen.getByText("A prévia aparece quando você enviar o arquivo 3D.")).toBeVisible();
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));

  expect(await screen.findByText("O tamanho do arquivo confere")).toBeVisible();
  expect(screen.getByText(/mesmo tamanho do prato que você cadastrou: 28 × 28 × 2,5 cm\. Falta testar no celular \(etapa 4\)/)).toBeVisible();
  expect(screen.getByText("prato.glb")).toBeVisible();
  // Medidas lidas do arquivo, na prévia.
  const lidas = screen.getByText("Medidas lidas do arquivo 3D.").previousElementSibling as HTMLElement;
  expect(within(lidas).getAllByRole("definition").map((d) => d.textContent)).toEqual(["28 cm", "28 cm", "2,5 cm"]);
  // Os números técnicos ficam recolhidos em "Ver detalhes técnicos".
  const detalhes = screen.getByText("Ver detalhes técnicos").closest("details");
  expect(detalhes).not.toHaveAttribute("open");
  fireEvent.click(screen.getByText("Ver detalhes técnicos"));
  const linhas = within(screen.getByRole("table")).getAllByRole("row");
  expect(linhas).toHaveLength(4);
  expect(within(linhas[3]).getAllByRole("cell").map((celula) => celula.textContent)).toEqual(["2,5 cm", "2,5 cm", "igual · 0%"]);
  expect(screen.getByText(/Liberado: o tamanho confere/)).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ glbUrl: expect.stringMatching(/^blob:/), arHabilitado: false }));

  fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
  await waitFor(() => expect(document.querySelector("model-viewer"))
    .toHaveAttribute("src", onChange.mock.lastCall?.[0].glbUrl));

  const ar = screen.getByRole("switch", { name: "Mostrar “Ver na minha mesa” no cardápio" });
  fireEvent.click(ar);
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ arHabilitado: true }));
  // O teste físico não mora mais aqui: só a etapa 4 marca "Testado no celular".
  expect(screen.queryByText(/Conferi em um celular/)).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ validacaoEscala: "validada-aparelho" }));
});

it("explica o tamanho diferente, mostra a tabela, oferece as correções e bloqueia o AR", async () => {
  const onChange = vi.fn();
  const aoCorrigirMedidas = vi.fn();
  const { rerender } = render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("O tamanho do arquivo confere");
  fireEvent.click(screen.getByRole("switch"));
  rerender(<Formulario restauranteSlug="demo" dimensoes={{ ...dimensoes, larguraCm: 35 }} onChange={onChange}
    aoCorrigirMedidas={aoCorrigirMedidas} />);
  expect(screen.getByText("O modelo está menor que o prato")).toBeVisible();
  expect(screen.getByText(/O arquivo mede 28 cm de largura, mas você cadastrou 35 cm\./)).toBeVisible();
  // Com o tamanho diferente, a tabela aparece direto (sem "Ver detalhes técnicos").
  expect(screen.queryByText("Ver detalhes técnicos")).not.toBeInTheDocument();
  const largura = within(screen.getByRole("table")).getAllByRole("row")[1];
  expect(within(largura).getAllByRole("cell").map((celula) => celula.textContent)).toEqual(["35 cm", "28 cm", "diferente · 20%"]);
  fireEvent.click(screen.getByRole("button", { name: "Corrigir as medidas" }));
  expect(aoCorrigirMedidas).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("Trocar o arquivo")).toHaveAttribute("type", "file");
  expect(screen.getByRole("switch")).toBeDisabled();
  expect(screen.getByText("Bloqueado até o tamanho conferir. O prato continua no cardápio com a foto.")).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
    validacaoEscala: "reprovada", arHabilitado: false,
  }));
});

it("rejeita extensão, tamanho, assinatura e versão inválidos em português", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  const v1 = glb.slice(0);
  new DataView(v1).setUint32(4, 1, true);
  for (const [arquivo, erro] of [
    [new File(["x"], "prato.txt"), "Selecione um arquivo .glb."],
    [new File([new Uint8Array(15_000_001)], "grande.glb"), "excede 15 MB"],
    [new File(["assinatura inválida"], "prato.glb"), "GLB inválido"],
    [new File([v1], "v1.glb"), "versão 2"],
  ] as const) {
    enviar("Selecionar arquivo GLB", arquivo);
    expect(await screen.findByRole("alert")).toHaveTextContent(erro);
    expect(screen.getByRole("switch")).toBeDisabled();
  }
  expect(onChange).not.toHaveBeenCalled();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it("valida USDZ opcional, reinicia a conferência na troca de GLB e remove o modelo", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("O tamanho do arquivo confere");
  expect(screen.getByText(/o iPhone usa um gerado a partir deste/)).toBeVisible();
  enviar("Selecionar USDZ opcional", new File(["texto"], "prato.usdz"));
  expect(await screen.findByRole("alert")).toHaveTextContent("assinatura ZIP");
  enviar("Selecionar USDZ opcional", new File([Uint8Array.of(0x50, 0x4b, 3, 4)], "prato.usdz"));
  expect(await screen.findByText(/A escala do USDZ só é conferida no iPhone/)).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
    usdzUrl: expect.stringMatching(/^blob:/), validacaoEscala: "pendente",
  }));
  fireEvent.click(screen.getByRole("switch"));
  enviar("Trocar arquivo GLB", new File(["erro"], "invalido.glb"));
  expect(await screen.findByRole("alert")).toHaveTextContent("GLB inválido");
  expect(onChange.mock.lastCall?.[0]).toMatchObject({ arHabilitado: true, validacaoEscala: "pendente" });

  enviar("Trocar arquivo GLB", new File([glb], "novo-prato.glb"));
  expect(await screen.findByText("novo-prato.glb")).toBeVisible();
  expect(onChange.mock.lastCall?.[0]).toMatchObject({ arHabilitado: false, validacaoEscala: "validada-arquivo" });
  expect(onChange.mock.lastCall?.[0].usdzUrl).toBeUndefined();

  // As ações do arquivo ficam num bloco só, sem o espaçamento do cartão entre elas (O5).
  const remover = screen.getByRole("button", { name: "Remover modelo" });
  expect(remover.parentElement).toHaveClass("grid", "justify-items-start");
  expect(remover.parentElement?.querySelector('input[accept=".usdz,model/vnd.usdz+zip,model/*"]')).not.toBeNull();
  fireEvent.click(remover);
  expect(onChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("ignora uma troca que termina depois de remover o modelo", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("O tamanho do arquivo confere");

  const arquivo = new File([glb], "troca.glb");
  const leitura = Promise.withResolvers<ArrayBuffer>();
  const ler = vi.spyOn(arquivo, "arrayBuffer").mockReturnValue(leitura.promise);
  enviar("Trocar arquivo GLB", arquivo);
  await waitFor(() => expect(ler).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button", { name: "Remover modelo" }));
  await act(async () => {
    leitura.resolve(glb);
  });
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("recupera a medida na mesma sessão e recusa a URL local de outro restaurante", async () => {
  const onChange = vi.fn<(modelo?: Modelo3D) => void>();
  const { unmount } = render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("O tamanho do arquivo confere");
  const valor = onChange.mock.lastCall?.[0];
  unmount();

  const { rerender } = render(<EditorModelo3D restauranteSlug="demo" dimensoes={dimensoes} valor={valor} onChange={onChange} />);
  expect(screen.getByText("O tamanho do arquivo confere")).toBeVisible();
  expect(screen.getByText("Ver detalhes técnicos")).toBeVisible();
  rerender(<EditorModelo3D restauranteSlug="bistro-aurora" dimensoes={dimensoes} valor={valor} onChange={onChange} />);
  expect(screen.getByText(/expirou ou pertence a outro restaurante/)).toBeVisible();
  expect(screen.queryByText("O tamanho do arquivo confere")).not.toBeInTheDocument();
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("remove um USDZ e recupera a conferência do GLB", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("O tamanho do arquivo confere");
  enviar("Selecionar USDZ opcional", new File([Uint8Array.of(0x50, 0x4b, 3, 4)], "prato.usdz"));
  expect(await screen.findByText(/iPhone: prato\.usdz\. A escala do USDZ só é conferida no iPhone/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remover USDZ" }));
  expect(screen.getByText(/Para iPhone \(opcional\)/)).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ usdzUrl: undefined }));
});

it("pede medidas positivas para um GLB e mostra falhas de leitura", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={{ ...dimensoes, alturaCm: 0 }} onChange={onChange} />);
  const falha = new File([glb], "falha.glb");
  vi.spyOn(falha, "arrayBuffer").mockRejectedValueOnce(new Error("arquivo indisponível"));
  enviar("Selecionar arquivo GLB", falha);
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível ler");
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  expect(await screen.findByText(/Preencha largura, profundidade e altura/)).toBeVisible();
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("modelo já salvo: compara as medidas lidas pelo servidor e mostra a tabela quando não confere", () => {
  const salvo: Modelo3D = {
    glbUrl: "/arquivos/demo/modelo.glb", posterUrl: "", dimensoes, validacaoEscala: "reprovada",
    arHabilitado: false, origem: "restaurante",
    // Exportado em centímetros: 100 vezes maior que o prato.
    medidasArquivo: { larguraCm: 2800, profundidadeCm: 2800, alturaCm: 250 },
  };
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} valor={salvo} onChange={vi.fn()} />);
  expect(screen.getByText("O modelo está maior que o prato")).toBeVisible();
  expect(screen.getByText(/O arquivo mede 2\.800 cm de largura, mas você cadastrou 28 cm/)).toBeVisible();
  const tabela = screen.getByRole("table");
  expect(within(tabela).getAllByText("2.800 cm")).toHaveLength(2);
  expect(screen.getByText("Trocar o arquivo")).toBeVisible();
});

it("modelo já salvo sem as medidas do servidor mantém o aviso geral", () => {
  const salvo: Modelo3D = {
    glbUrl: "/arquivos/demo/modelo.glb", posterUrl: "", dimensoes, validacaoEscala: "reprovada",
    arHabilitado: false, origem: "restaurante",
  };
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} valor={salvo} onChange={vi.fn()} />);
  expect(screen.getByText("O tamanho do arquivo não confere")).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

it("modelo salvo criado a partir de uma foto: avisa que é aproximação e oferece o escaneamento", () => {
  const base: Modelo3D = {
    glbUrl: "/arquivos/demo/prato-da-foto.glb", posterUrl: "", dimensoes, validacaoEscala: "validada-arquivo",
    arHabilitado: false, origem: "restaurante",
  };
  const { rerender } = render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} valor={{ ...base, pratoDaFoto: true }} onChange={vi.fn()} />);
  const titulo = screen.getByText("Este 3D é uma aproximação");
  const aviso = titulo.closest("div.movimento-aparecer") as HTMLElement;
  expect(aviso).toHaveTextContent(/formato do prato com a sua foto por cima/);
  expect(aviso).toHaveTextContent(/a comida não tem o volume nem os detalhes reais/);
  expect(within(aviso).getByRole("button", { name: "Escanear com o celular" })).toBeVisible();

  // Outro arquivo (sem a marca): o aviso some.
  rerender(<EditorModelo3D restauranteSlug="demo" produtoSlug="outro" dimensoes={dimensoes} valor={base} onChange={vi.fn()} />);
  expect(screen.queryByText("Este 3D é uma aproximação")).not.toBeInTheDocument();
});
