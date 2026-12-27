import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { mostrarSeloAproximado, SELO_3D_APROXIMADO_LIGADO } from "./models/selo-aproximado";
import { PRODUTOS_DEMO } from "./services/dados-demo";
import { montarDetalheProduto } from "./view-models/produto-view-model";
import { ProdutoView } from "./views/produto-view";

/** Prato de teste da demo com o modelo marcado (ou não) como feito de uma foto. */
function pratoDemo(pratoDaFoto?: true) {
  const prato = PRODUTOS_DEMO.find((p) => p.slug === "prato-referencia-28cm")!;
  return { ...prato, modelo: { ...prato.modelo!, ...(pratoDaFoto ? { pratoDaFoto } : {}) } };
}

// A leitura do banco (medidas_arquivo.pratoDaFoto → modelo.pratoDaFoto) fica em
// services/cardapio-service.test.ts, que roda com o banco do catálogo.
const TEXTO_SELO = /3D aproximado, feito a partir de uma foto do prato/;

describe("mostrarSeloAproximado", () => {
  it("fica desligado até a decisão do Isaac, mesmo com o modelo feito de foto", () => {
    expect(SELO_3D_APROXIMADO_LIGADO).toBe(false);
    expect(mostrarSeloAproximado({ pratoDaFoto: true })).toBe(false);
  });

  it("com a chave ligada, só aparece em modelo feito de uma foto", () => {
    expect(mostrarSeloAproximado({ pratoDaFoto: true }, true)).toBe(true);
    expect(mostrarSeloAproximado({}, true)).toBe(false);
    expect(mostrarSeloAproximado({ pratoDaFoto: false }, true)).toBe(false);
  });
});

describe("selo na página do produto", () => {
  it("com a chave desligada, o view-model não liga o selo", () => {
    expect(montarDetalheProduto("demo", pratoDemo(true)).modelo?.aproximado).toBe(false);
  });

  it("mostra o selo quando o view-model pede e some sem ele", () => {
    const detalhe = montarDetalheProduto("demo", pratoDemo(true));
    const { unmount } = render(<ProdutoView produto={{ ...detalhe, modelo: { ...detalhe.modelo!, aproximado: true } }} />);
    expect(screen.getByText(TEXTO_SELO)).toBeInTheDocument();
    unmount();
    render(<ProdutoView produto={detalhe} />);
    expect(screen.queryByText(TEXTO_SELO)).not.toBeInTheDocument();
  });
});
