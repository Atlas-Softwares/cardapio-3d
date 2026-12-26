import { describe, expect, it } from "vitest";

import type { Modelo3D } from "@/shared/types/modelo-3d";

import type { ProdutoPainel } from "./painel";
import { avisoDeDivergencia, resumoDasSituacoes, situacaoDoProduto } from "./situacao-produto";

const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 4 };

/** Produto mínimo para os testes, com modelo opcional. */
function produto(modelo?: Partial<Modelo3D>, comMedidas = true): ProdutoPainel {
  return {
    id: "p", slug: "p", restauranteSlug: "demo", categoriaSlug: "pratos", nome: "Prato", descricao: "",
    precoCentavos: 1000, foto: { url: "/f.svg", descricao: "", ilustrativa: false },
    dimensoes: comMedidas ? medidas : undefined,
    modelo: modelo && {
      glbUrl: "/m.glb", posterUrl: "", dimensoes: medidas, validacaoEscala: "validada-arquivo",
      arHabilitado: true, origem: "modelagem", ...modelo,
    },
  } as ProdutoPainel;
}

describe("situacaoDoProduto", () => {
  it("mapeia a conferência de escala para a linguagem do dono do restaurante", () => {
    expect(situacaoDoProduto(produto({ validacaoEscala: "validada-aparelho" }))).toBe("testado-no-celular");
    expect(situacaoDoProduto(produto({ validacaoEscala: "validada-arquivo" }))).toBe("falta-testar");
    expect(situacaoDoProduto(produto({ validacaoEscala: "pendente" }))).toBe("falta-testar");
    expect(situacaoDoProduto(produto({ validacaoEscala: "reprovada" }))).toBe("revise-a-escala");
    expect(situacaoDoProduto(produto({ glbUrl: " " }))).toBe("arquivo-com-problema");
  });

  it("sem modelo: com medidas falta o 3D; sem medidas fica só com foto", () => {
    expect(situacaoDoProduto(produto())).toBe("falta-o-modelo");
    expect(situacaoDoProduto(produto(undefined, false))).toBe("so-com-foto");
  });
});

describe("resumoDasSituacoes", () => {
  it("conta testados, os que faltam testar e os que precisam de atenção", () => {
    expect(
      resumoDasSituacoes([
        produto({ validacaoEscala: "validada-aparelho" }),
        produto({ validacaoEscala: "validada-aparelho" }),
        produto({ validacaoEscala: "validada-arquivo" }),
        produto({ validacaoEscala: "reprovada" }),
        produto(),
      ]),
    ).toBe("2 testados no celular · 1 falta testar · 1 precisa de atenção");
  });

  it("omite partes zeradas e devolve null sem nada a contar", () => {
    expect(resumoDasSituacoes([produto({ validacaoEscala: "pendente" }), produto({ validacaoEscala: "pendente" })])).toBe(
      "2 faltam testar",
    );
    expect(resumoDasSituacoes([produto(undefined, false)])).toBeNull();
    expect(resumoDasSituacoes([])).toBeNull();
  });
});

describe("avisoDeDivergencia", () => {
  it("avisa quando o arquivo salvo diverge mais de 10% em alguma medida, citando a pior", () => {
    const aviso = avisoDeDivergencia(produto({ medidasArquivo: { larguraCm: 2800, profundidadeCm: 2800, alturaCm: 400 } }));
    expect(aviso).toMatch(/^O arquivo 3D mede 2\.800 cm de largura e o cadastro diz 28 cm \(diferença de 9\.900%\)\./);
    expect(aviso).toMatch(/unidade em que o arquivo foi exportado/);
    expect(avisoDeDivergencia(produto({ medidasArquivo: { larguraCm: 28, profundidadeCm: 28, alturaCm: 5 } })))
      .toMatch(/4 cm \(diferença de 25%\)/);
  });

  it("fica quieto até 10%, sem modelo ou sem as medidas lidas do arquivo", () => {
    expect(avisoDeDivergencia(produto({ medidasArquivo: { larguraCm: 30.8, profundidadeCm: 28, alturaCm: 4 } }))).toBeNull();
    expect(avisoDeDivergencia(produto({ medidasArquivo: undefined }))).toBeNull();
    expect(avisoDeDivergencia(produto())).toBeNull();
  });

  it("arquivo sem volume em um eixo também gera o aviso", () => {
    expect(avisoDeDivergencia(produto({ medidasArquivo: { larguraCm: 28, profundidadeCm: 28, alturaCm: 0 } })))
      .toMatch(/mede 0 cm de altura e o cadastro diz 4 cm \(diferença de 100%\)/);
  });
});
