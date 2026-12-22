import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import type { Modelo3D } from "@/shared/types/modelo-3d";

import type { PropsTesteNoCelular } from "../models/editor-modelo-3d";
import { TesteNoCelular } from "./teste-no-celular";

const { toDataURL } = vi.hoisted(() => ({
  toDataURL: vi.fn(async () => "data:image/png;base64,cXI="),
}));
vi.mock("qrcode", () => ({ default: { toDataURL } }));

/** Medidas cadastradas do prato. */
const dimensoes = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };

/** Modelo já salvo no servidor, com o tamanho conferido e o AR ligado. */
const salvo: Modelo3D = {
  glbUrl: "/arquivos/prato.glb", posterUrl: "", dimensoes,
  validacaoEscala: "validada-arquivo", arHabilitado: true, origem: "restaurante",
};

/** Repassa o valor atualizado, como o formulário do painel. */
function Etapa({ valor, onChange, ...props }: PropsTesteNoCelular) {
  const [modelo, setModelo] = useState(valor);
  return <TesteNoCelular {...props} valor={modelo} onChange={(novo) => {
    setModelo(novo);
    onChange(novo);
  }} />;
}

it("gera o QR da página pública, com o link e o aviso de HTTPS", async () => {
  render(<Etapa restauranteSlug="demo" produtoSlug="prato-referencia" publicado dimensoes={dimensoes} valor={salvo} onChange={vi.fn()} />);
  const url = new URL("/demo/prato-referencia", window.location.origin).href;
  expect(await screen.findByAltText("QR Code da página pública do produto")).toHaveAttribute("src", "data:image/png;base64,cXI=");
  expect(toDataURL).toHaveBeenCalledWith(url, expect.objectContaining({ margin: 4 }));
  expect(screen.getByText(url.replace(/^https?:\/\//, ""))).toBeVisible();
  const link = screen.getByRole("link", { name: /^Abrir página pública do produto\s*\(abre em nova aba\)$/ });
  expect(link).toHaveAttribute("href", url);
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByText("Precisa de HTTPS")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Teste com um prato de verdade" })).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
});

it("mantém o link público se a geração do QR falhar", async () => {
  toDataURL.mockRejectedValueOnce(new Error("QR indisponível"));
  render(<Etapa restauranteSlug="demo" produtoSlug="prato" publicado dimensoes={dimensoes} valor={salvo} onChange={vi.fn()} />);
  expect(await screen.findByText(/QR Code indisponível/)).toBeVisible();
  expect(screen.getByRole("link", { name: /Abrir página pública do produto/ }))
    .toHaveAttribute("href", new URL("/demo/prato", window.location.origin).href);
});

it("só marca “Testado no celular” com o “Sim, bateu” tocado pela pessoa", () => {
  const onChange = vi.fn();
  render(<Etapa restauranteSlug="demo" produtoSlug="prato" publicado dimensoes={dimensoes} valor={salvo} onChange={onChange} />);
  const sim = screen.getByRole("button", { name: "Sim, bateu" });
  expect(sim).toHaveAttribute("aria-pressed", "false");
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(sim);
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ validacaoEscala: "validada-aparelho", arHabilitado: true }));
  expect(sim).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/Salvar produto” para guardar o resultado/)).toBeVisible();
});

it("“Não, ficou diferente” tira a marca de testado e desliga o “Ver na minha mesa”", () => {
  const onChange = vi.fn();
  render(<Etapa restauranteSlug="demo" produtoSlug="prato" publicado dimensoes={dimensoes}
    valor={{ ...salvo, validacaoEscala: "validada-aparelho" }} onChange={onChange} />);
  expect(screen.getByRole("button", { name: "Sim, bateu" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Não, ficou diferente" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ validacaoEscala: "pendente", arHabilitado: false }));
  expect(screen.getByRole("button", { name: "Não, ficou diferente" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Sim, bateu" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByText(/O “Ver na minha mesa” foi desligado/)).toBeVisible();
});

it.each([
  ["sem salvar o produto", { publicado: false, valor: salvo }, "Salve o produto antes"],
  ["com arquivo novo ainda não salvo", { publicado: true, valor: { ...salvo, glbUrl: "blob:novo" } }, "Salve o produto antes"],
  ["sem modelo", { publicado: true, valor: undefined }, "Envie o arquivo 3D na etapa 3"],
  ["com o tamanho diferente", { publicado: true, valor: { ...salvo, validacaoEscala: "reprovada" as const } }, "Primeiro resolva o tamanho"],
  ["sem as medidas", { publicado: true, valor: salvo, dimensoes: { ...dimensoes, alturaCm: 0 } }, "Preencha as medidas do prato"],
])("não deixa responder %s", (_caso, props, motivo) => {
  const onChange = vi.fn();
  render(<Etapa restauranteSlug="demo" produtoSlug="prato" dimensoes={dimensoes} onChange={onChange} {...props} />);
  expect(screen.getByText(new RegExp(motivo))).toBeVisible();
  for (const nome of ["Sim, bateu", "Não, ficou diferente"]) {
    expect(screen.getByRole("button", { name: nome })).toBeDisabled();
  }
  expect(onChange).not.toHaveBeenCalled();
});

it("pede para salvar antes de gerar o QR", () => {
  render(<Etapa restauranteSlug="demo" produtoSlug="prato" publicado={false} dimensoes={dimensoes} valor={salvo} onChange={vi.fn()} />);
  expect(screen.getByText("Salve o produto para gerar o QR Code.")).toBeVisible();
  expect(screen.queryByRole("link", { name: /Abrir página pública/ })).not.toBeInTheDocument();
});
