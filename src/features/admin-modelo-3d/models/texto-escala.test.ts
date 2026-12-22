import { describe, expect, it } from "vitest";
import type { Modelo3D } from "@/shared/types/modelo-3d";

import { conferirGlb } from "./conferencia-escala";
import { avisoDoTamanho, formatarCm, formatarMedidas } from "./texto-escala";

const cadastro = { larguraCm: 10, profundidadeCm: 6.8, alturaCm: 4.4 };
const modelo: Modelo3D = {
  glbUrl: "/abacate.glb", posterUrl: "", dimensoes: cadastro,
  validacaoEscala: "validada-arquivo", arHabilitado: false, origem: "restaurante",
};

describe("formatação", () => {
  it("usa vírgula e no máximo 1 casa", () => {
    expect(formatarCm(6.8)).toBe("6,8 cm");
    expect(formatarCm(28.04)).toBe("28 cm");
    expect(formatarMedidas(cadastro)).toBe("10 × 6,8 × 4,4 cm");
  });
});

describe("avisoDoTamanho", () => {
  it("confirma o tamanho e lembra do teste no celular", () => {
    const aviso = avisoDoTamanho(modelo, conferirGlb(cadastro, cadastro), true);
    expect(aviso).toEqual({
      tom: "sucesso",
      titulo: "O tamanho do arquivo confere",
      texto: "O arquivo 3D tem o mesmo tamanho do prato que você cadastrou: 10 × 6,8 × 4,4 cm. Falta testar no celular (etapa 4).",
    });
    expect(avisoDoTamanho({ ...modelo, validacaoEscala: "validada-aparelho" }, conferirGlb(cadastro, cadastro), true).texto)
      .toMatch(/Já foi testado no celular/);
  });

  it("explica a medida mais diferente, dizendo se está maior ou menor", () => {
    const maior = avisoDoTamanho(modelo, conferirGlb({ ...cadastro, larguraCm: 28 }, cadastro), true);
    expect(maior).toEqual({
      tom: "atencao",
      titulo: "O modelo está maior que o prato",
      texto: "O arquivo mede 28 cm de largura, mas você cadastrou 10 cm. Confira a medida ou peça um arquivo corrigido a quem fez o modelo.",
    });
    const menor = avisoDoTamanho(modelo, conferirGlb({ ...cadastro, alturaCm: 2 }, cadastro), true);
    expect(menor.titulo).toBe("O modelo está menor que o prato");
    expect(menor.texto).toMatch(/^O arquivo mede 2 cm de altura, mas você cadastrou 4,4 cm\./);
  });

  it("pede as medidas antes de conferir", () => {
    expect(avisoDoTamanho(modelo, undefined, false)).toMatchObject({ tom: "info", titulo: "Faltam as medidas do prato" });
  });

  it("usa o resultado salvo quando o arquivo não foi lido nesta sessão", () => {
    expect(avisoDoTamanho({ ...modelo, validacaoEscala: "reprovada" }, undefined, true))
      .toMatchObject({ tom: "atencao", titulo: "O tamanho do arquivo não confere" });
    expect(avisoDoTamanho({ ...modelo, validacaoEscala: "pendente" }, undefined, true))
      .toMatchObject({ tom: "info", titulo: "O tamanho ainda não foi conferido" });
    expect(avisoDoTamanho(modelo, undefined, true))
      .toEqual({ tom: "sucesso", titulo: "O tamanho do arquivo confere", texto: "Conferido ao salvar. Falta testar no celular (etapa 4)." });
  });
});
