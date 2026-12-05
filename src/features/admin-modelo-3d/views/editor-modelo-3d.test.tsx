import { Document, NodeIO } from "@gltf-transform/core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { EditorModelo3D } from "./editor-modelo-3d";

vi.mock("@google/model-viewer", () => ({}));

const { toDataURL } = vi.hoisted(() => ({
  toDataURL: vi.fn(async () => "data:image/png;base64,cXI="),
}));
vi.mock("qrcode", () => ({ default: { toDataURL } }));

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

it("mostra a tabela do GLB, abre a prévia e só confirma o teste físico por ação manual", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  expect(screen.getByRole("switch")).toBeDisabled();
  expect(screen.getByText(/Sem modelo, o produto aparece com a foto/)).toBeVisible();
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));

  expect(await screen.findByText("Escala conferida no arquivo 3D")).toBeVisible();
  const linhas = within(screen.getByRole("table")).getAllByRole("row");
  expect(linhas).toHaveLength(4);
  expect(within(linhas[3]).getAllByRole("cell").map((celula) => celula.textContent)).toEqual(["2,5", "2,5", "0%"]);
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ glbUrl: expect.stringMatching(/^blob:/), arHabilitado: false }));

  fireEvent.click(screen.getByRole("button", { name: "Girar em 3D" }));
  await waitFor(() => expect(document.querySelector("model-viewer"))
    .toHaveAttribute("src", onChange.mock.lastCall?.[0].glbUrl));

  fireEvent.click(screen.getByRole("switch"));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ arHabilitado: true }));
  const confirmar = screen.getByLabelText("Conferi em um celular com um prato real medido");
  expect(confirmar).not.toBeChecked();
  fireEvent.click(confirmar);
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ validacaoEscala: "validada-aparelho" }));
  fireEvent.click(confirmar);
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ validacaoEscala: "validada-arquivo" }));
});

it("recalcula a escala ao mudar medidas cadastradas e desliga AR quando reprovada", async () => {
  const onChange = vi.fn();
  const { rerender } = render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("Escala conferida no arquivo 3D");
  fireEvent.click(screen.getByRole("switch"));
  fireEvent.click(screen.getByLabelText("Conferi em um celular com um prato real medido"));
  rerender(<Formulario restauranteSlug="demo" dimensoes={{ ...dimensoes, larguraCm: 35 }} onChange={onChange} />);
  expect(screen.getByText("Escala reprovada")).toBeVisible();
  expect(screen.getByRole("switch")).toBeDisabled();
  expect(screen.getByLabelText("Conferi em um celular com um prato real medido")).toBeDisabled();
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
  await screen.findByText("Escala conferida no arquivo 3D");
  expect(screen.getByText(/iPhone usa um gerado a partir do GLB/)).toBeVisible();
  enviar("Selecionar USDZ opcional", new File(["texto"], "prato.usdz"));
  expect(await screen.findByRole("alert")).toHaveTextContent("assinatura ZIP");
  enviar("Selecionar USDZ opcional", new File([Uint8Array.of(0x50, 0x4b, 3, 4)], "prato.usdz"));
  expect(await screen.findByText(/A escala do USDZ só é conferida no iPhone/)).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
    usdzUrl: expect.stringMatching(/^blob:/), validacaoEscala: "pendente",
  }));
  fireEvent.click(screen.getByLabelText("Conferi em um celular com um prato real medido"));
  fireEvent.click(screen.getByRole("switch"));
  enviar("Trocar arquivo GLB", new File(["erro"], "invalido.glb"));
  expect(await screen.findByRole("alert")).toHaveTextContent("GLB inválido");
  expect(onChange.mock.lastCall?.[0]).toMatchObject({ arHabilitado: true, validacaoEscala: "validada-aparelho" });

  enviar("Trocar arquivo GLB", new File([glb], "novo-prato.glb"));
  expect(await screen.findByText("novo-prato.glb")).toBeVisible();
  expect(onChange.mock.lastCall?.[0]).toMatchObject({ arHabilitado: false, validacaoEscala: "validada-arquivo" });
  expect(onChange.mock.lastCall?.[0].usdzUrl).toBeUndefined();

  fireEvent.click(screen.getByRole("button", { name: "Remover modelo" }));
  expect(onChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("ignora uma troca que termina depois de remover o modelo", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("Escala conferida no arquivo 3D");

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
  await screen.findByText("Escala conferida no arquivo 3D");
  const valor = onChange.mock.lastCall?.[0];
  unmount();

  const { rerender } = render(<EditorModelo3D restauranteSlug="demo" dimensoes={dimensoes} valor={valor} onChange={onChange} />);
  expect(screen.getByRole("table")).toBeVisible();
  rerender(<EditorModelo3D restauranteSlug="bistro-aurora" dimensoes={dimensoes} valor={valor} onChange={onChange} />);
  expect(screen.getByText(/expirou ou pertence a outro restaurante/)).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByRole("switch")).toBeDisabled();
});

it("gera QR com o link público do produto e apresenta o roteiro físico", async () => {
  render(<EditorModelo3D restauranteSlug="demo" produtoSlug="prato-referencia" dimensoes={dimensoes} onChange={vi.fn()} />);
  fireEvent.click(screen.getByText("Testar no celular"));
  const imagem = await screen.findByAltText("QR Code da página pública do produto");
  const url = new URL("/demo/prato-referencia", window.location.origin).href;
  expect(imagem).toHaveAttribute("src", "data:image/png;base64,cXI=");
  expect(toDataURL).toHaveBeenCalledWith(url, expect.objectContaining({ margin: 4 }));
  expect(screen.getByRole("link", { name: "Abrir página pública do produto" })).toHaveAttribute("href", url);
  expect(screen.getByText(/Abra a página pública em HTTPS/)).toBeVisible();
});

it("remove um USDZ e recupera a conferência do GLB", async () => {
  const onChange = vi.fn();
  render(<Formulario restauranteSlug="demo" dimensoes={dimensoes} onChange={onChange} />);
  enviar("Selecionar arquivo GLB", new File([glb], "prato.glb"));
  await screen.findByText("Escala conferida no arquivo 3D");
  enviar("Selecionar USDZ opcional", new File([Uint8Array.of(0x50, 0x4b, 3, 4)], "prato.usdz"));
  await screen.findByText("Escala ainda em conferência");
  fireEvent.click(screen.getByRole("button", { name: "Remover USDZ" }));
  expect(screen.getByText("Escala conferida no arquivo 3D")).toBeVisible();
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ usdzUrl: undefined }));
});

it("mantém o link público se a geração do QR falhar", async () => {
  toDataURL.mockRejectedValueOnce(new Error("QR indisponível"));
  render(<EditorModelo3D restauranteSlug="demo" produtoSlug="prato" dimensoes={dimensoes} onChange={vi.fn()} />);
  fireEvent.click(screen.getByText("Testar no celular"));
  expect(await screen.findByText(/QR Code indisponível/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Abrir página pública do produto" }))
    .toHaveAttribute("href", new URL("/demo/prato", window.location.origin).href);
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
