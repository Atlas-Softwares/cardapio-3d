import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";
import { EditorModelo3D } from "./editor-modelo-3d";

vi.mock("@google/model-viewer", () => ({}));

// O jsdom não tem canvas: o recorte devolve um JPEG mínimo (como o do canvas, com JFIF).
const jpeg = Uint8Array.of(0xff, 0xd8,
  0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x00, 0x04, 0x00, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  0xff, 0xd9);
const recortarFoto = vi.fn(async () => jpeg);
vi.mock("../services/prato-da-foto", async (original) => ({
  ...(await original<typeof import("../services/prato-da-foto")>()),
  recortarFoto: (...args: unknown[]) => recortarFoto(...(args as [])),
}));

// O jsdom não carrega imagens: a foto "abre" com 4000 × 3000 px logo depois do src.
const ImagemOriginal = globalThis.Image;
beforeEach(() => {
  globalThis.Image = class {
    naturalWidth = 4000;
    naturalHeight = 3000;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_: string) { queueMicrotask(() => this.onload?.()); }
  } as unknown as typeof Image;
});
afterEach(() => { globalThis.Image = ImagemOriginal; });

/** Formulário mínimo, como a ficha do produto no painel. */
function Formulario({ aoCalibrar }: { aoCalibrar: (d: DimensoesFisicas) => void }) {
  const [modelo, setModelo] = useState<Modelo3D>();
  const [dimensoes, setDimensoes] = useState<DimensoesFisicas>({ larguraCm: 0, profundidadeCm: 0, alturaCm: 0 });
  return <EditorModelo3D restauranteSlug="demo" nomeProduto="Risoto de Cogumelos" dimensoes={dimensoes} valor={modelo} onChange={setModelo}
    aoCalibrar={(novas) => { setDimensoes(novas); aoCalibrar(novas); }} />;
}

it("cria o 3D a partir de uma foto, no tamanho real, e grava as medidas no produto", async () => {
  const aoCalibrar = vi.fn();
  render(<Formulario aoCalibrar={aoCalibrar} />);
  fireEvent.click(screen.getByRole("button", { name: "Criar 3D com uma foto" }));
  const folha = screen.getByRole("dialog", { name: "Criar o 3D com uma foto do prato" });
  // Antes de gerar, a folha avisa que o resultado é uma aproximação (ESCOPO §4).
  expect(within(folha).getByText(/O resultado é uma aproximação:/).closest("p"))
    .toHaveTextContent(/prefira escanear o prato ou o arquivo 3D do fornecedor/);

  // Sem foto, explica o que falta.
  fireEvent.click(within(folha).getByRole("button", { name: "Gerar modelo 3D" }));
  expect(within(folha).getByRole("alert")).toHaveTextContent("Tire ou escolha a foto do prato primeiro.");

  const entrada = within(folha).getByLabelText("Tirar ou escolher a foto");
  expect(entrada).toHaveAttribute("accept", "image/*");
  expect(entrada).toHaveAttribute("capture", "environment");
  fireEvent.change(entrada, { target: { files: [new File(["x"], "prato.jpg", { type: "image/jpeg" })] } });
  expect(await within(folha).findByRole("img", { name: "Foto do prato escolhida" })).toBeVisible();
  fireEvent.change(within(folha).getByLabelText("Tamanho do círculo"), { target: { value: "0.4" } });

  // Medida fora do aceito: avisa e não gera.
  fireEvent.change(within(folha).getByLabelText("Diâmetro do prato (cm)"), { target: { value: "2" } });
  fireEvent.click(within(folha).getByRole("button", { name: "Gerar modelo 3D" }));
  expect(within(folha).getByRole("alert")).toHaveTextContent("O diâmetro precisa ficar entre 5 e 80 cm.");
  expect(recortarFoto).not.toHaveBeenCalled();

  fireEvent.change(within(folha).getByLabelText("Diâmetro do prato (cm)"), { target: { value: "28" } });
  fireEvent.change(within(folha).getByLabelText("Comida acima da borda (cm)"), { target: { value: "4,5" } });
  fireEvent.click(within(folha).getByRole("button", { name: "Gerar modelo 3D" }));

  await waitFor(() => expect(aoCalibrar).toHaveBeenCalledWith({ larguraCm: 28, profundidadeCm: 28, alturaCm: 7 }));
  expect(recortarFoto).toHaveBeenCalledWith(expect.anything(), { x: 0.5, y: 0.5, raio: 0.4 });
  expect(await screen.findByText("risoto-de-cogumelos-da-foto.glb")).toBeVisible();
  expect(folha).not.toHaveAttribute("open");
  // O modelo gerado fica marcado como aproximação no editor, com o caminho para o escaneamento.
  expect(screen.getByText("Este 3D é uma aproximação")).toBeVisible();
  expect(screen.getByText(/escaneie o prato com o celular ou peça o arquivo 3D a quem fez o modelo/)).toBeVisible();
});
