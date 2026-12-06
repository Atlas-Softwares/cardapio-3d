import { Document, NodeIO } from "@gltf-transform/core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";
import { escalarGlb } from "../services/escalar-glb";
import { EditorModelo3D } from "./editor-modelo-3d";

vi.mock("@google/model-viewer", () => ({}));

/** GLB "escaneado" em escala errada: 2,8 × 2,8 × 0,25 cm (10 vezes menor que o prato real). */
let escaneado: ArrayBuffer;

beforeAll(async () => {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const vertices = doc.createAccessor().setType("VEC3").setBuffer(buffer)
    .setArray(new Float32Array([0, 0, 0, 0.028, 0, 0, 0, 0.0025, 0.028]));
  const mesh = doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute("POSITION", vertices));
  doc.getRoot().setDefaultScene(doc.createScene().addChild(doc.createNode().setMesh(mesh)));
  escaneado = Uint8Array.from(await new NodeIO().writeBinary(doc)).buffer;
});

/** Formulário mínimo: guarda o modelo e as medidas como o painel de produtos. */
function Formulario({ aoCalibrar }: { /** Espia as medidas recebidas da calibração. */ aoCalibrar: (d: DimensoesFisicas) => void }) {
  const [modelo, setModelo] = useState<Modelo3D>();
  const [dimensoes, setDimensoes] = useState<DimensoesFisicas>({ larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 });
  return <EditorModelo3D restauranteSlug="demo" nomeProduto="Risoto" dimensoes={dimensoes} valor={modelo} onChange={setModelo}
    aoCalibrar={(novas) => { setDimensoes(novas); aoCalibrar(novas); }} />;
}

it("calibra o modelo escaneado pelo diâmetro real e libera a conferência", async () => {
  const aoCalibrar = vi.fn();
  render(<Formulario aoCalibrar={aoCalibrar} />);
  const entrada = screen.getByLabelText("Selecionar arquivo GLB", { exact: true });
  expect(entrada).toHaveAttribute("accept", ".glb,model/gltf-binary,model/*");
  fireEvent.change(entrada, { target: { files: [new File([escaneado], "prato.glb")] } });

  expect(await screen.findByText("Seu modelo mede 2,8 cm de diâmetro (maior lado).")).toBeVisible();
  expect(screen.getByText("O modelo está menor que o prato")).toBeVisible();
  const aplicar = screen.getByRole("button", { name: "Aplicar tamanho real" });
  expect(aplicar).toBeDisabled();

  fireEvent.change(screen.getByLabelText(/Diâmetro real do prato/), { target: { value: "28" } });
  expect(screen.getByText("Seu modelo mede 2,8 cm; o prato real mede 28 cm.")).toBeVisible();
  expect(screen.getByText("Depois do ajuste: 28 cm × 28 cm, altura 2,5 cm.")).toBeVisible();
  fireEvent.click(aplicar);

  expect(await screen.findByText("Tamanho ajustado para 28 cm. Salve o produto para gravar.")).toBeVisible();
  expect(aoCalibrar).toHaveBeenCalledWith({ larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 });
  expect(screen.getByText("prato-calibrado.glb")).toBeVisible();
  expect(await screen.findByText("O tamanho do arquivo confere")).toBeVisible();
  expect(screen.getByText("Seu modelo mede 28 cm de diâmetro (maior lado).")).toBeVisible();
});

it("abre o guia de escaneamento com apps, dicas e o QR do painel, avisando do login no celular", () => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute("open", ""); });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) { this.removeAttribute("open"); });
  render(<Formulario aoCalibrar={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Escanear com o celular" }));

  const guia = screen.getByRole("dialog", { name: "Escanear o prato com o celular" });
  expect(guia).toHaveTextContent("Scaniverse");
  expect(guia).toHaveTextContent("Polycam");
  expect(guia).toHaveTextContent("60 a 80 fotos");
  expect(guia).toHaveTextContent("No celular, entre no painel com o mesmo e-mail e senha");
  expect(guia).toHaveTextContent("Risoto");
  expect(screen.getByRole("img", { name: "QR Code do painel para abrir no celular" })).toBeInTheDocument();
  expect(screen.getByText(`${window.location.origin}/painel?restaurante=demo`)).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
  expect(guia).not.toHaveAttribute("open");
});

it("recusa reescalar um arquivo que não é GLB", async () => {
  await expect(escalarGlb(new File(["nada"], "x.glb"), 2)).rejects.toThrow("Não foi possível ajustar o tamanho do arquivo.");
});

it("mantém a mensagem de erro quando o diâmetro aplicado não fecha", async () => {
  render(<Formulario aoCalibrar={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Selecionar arquivo GLB", { exact: true }),
    { target: { files: [new File([escaneado], "prato.glb")] } });
  await screen.findByText("Seu modelo mede 2,8 cm de diâmetro (maior lado).");
  fireEvent.change(screen.getByLabelText(/Diâmetro real do prato/), { target: { value: "500" } });
  await waitFor(() => expect(screen.getByRole("button", { name: "Aplicar tamanho real" })).toBeDisabled());
});
