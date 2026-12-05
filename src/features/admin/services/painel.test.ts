import { beforeEach, describe, expect, it } from "vitest";
import { podeGerenciar } from "../models/painel";
import { obterDadosPainel } from "./dados-iniciais";
import { aplicarEdicao } from "./edicoes-painel";
import { gravarStorePainel, lerStorePainel } from "./store-painel";

const demo = { restauranteSlug: "demo" };
const aurora = { restauranteSlug: "bistro-aurora" };

beforeEach(() => localStorage.clear());

describe("autorização e store do painel", () => {
  it("recusa leitura, edição e persistência de outro restaurante", async () => {
    const baseDemo = await obterDadosPainel(demo, "demo");
    const baseAurora = await obterDadosPainel(aurora, "bistro-aurora");
    expect(podeGerenciar(demo, "bistro-aurora")).toBe(false);
    expect(podeGerenciar({ restauranteSlug: "painel" }, "painel")).toBe(false);
    await expect(obterDadosPainel(demo, "bistro-aurora")).rejects.toThrow("Acesso negado");
    expect(() => aplicarEdicao(demo, "bistro-aurora", baseAurora, { tipo: "categoria", nome: "Inválida" })).toThrow("Acesso negado");
    expect(() => aplicarEdicao(demo, "demo", baseDemo, { tipo: "identidade", valor: baseAurora.restaurante })).toThrow("Acesso negado");
    expect(() => lerStorePainel(demo, "bistro-aurora", baseAurora, localStorage)).toThrow("Acesso negado");
    expect(() => gravarStorePainel(demo, "demo", baseAurora, baseDemo, localStorage)).toThrow("Acesso negado");
    expect(localStorage.length).toBe(0);
  });

  it("separa as cópias locais e mantém arquivos de objeto fora do armazenamento", async () => {
    const baseDemo = await obterDadosPainel(demo, "demo");
    const baseAurora = await obterDadosPainel(aurora, "bistro-aurora");
    const [produto] = baseDemo.produtos;
    const alterado = {
      ...baseDemo,
      restaurante: { ...baseDemo.restaurante, nome: "Novo nome", logo: "blob:logo" },
      produtos: [{ ...produto, foto: { ...produto.foto, url: "blob:foto" },
        modelo: { ...produto.modelo!, glbUrl: "blob:glb" } }],
    };
    gravarStorePainel(demo, "demo", alterado, baseDemo, localStorage);
    gravarStorePainel(aurora, "bistro-aurora", baseAurora, baseAurora, localStorage);
    const recuperado = lerStorePainel(demo, "demo", baseDemo, localStorage);
    expect(recuperado.restaurante).toMatchObject({ nome: "Novo nome", logo: baseDemo.restaurante.logo });
    expect(recuperado.produtos[0].foto.url).toBe(produto.foto.url);
    expect(recuperado.produtos[0].modelo).toBeUndefined();
    expect(localStorage.getItem("cardapio3d:painel:v1:demo")).not.toContain("blob:");
    expect(lerStorePainel(aurora, "bistro-aurora", baseAurora, localStorage).restaurante).toEqual(baseAurora.restaurante);
    expect((await obterDadosPainel(demo, "demo")).restaurante.nome).toBe(baseDemo.restaurante.nome);
  });

  it("preserva vínculos de categoria e recusa cadastros inválidos", async () => {
    const base = await obterDadosPainel(demo, "demo");
    const [categoria] = base.categorias;
    const [produto] = base.produtos;
    expect(() => aplicarEdicao(demo, "demo", base, { tipo: "excluir-categoria", id: categoria.id })).toThrow("Mova ou exclua");
    expect(() => aplicarEdicao(demo, "demo", base, { tipo: "produto", valor: { ...produto, dimensoes: undefined } })).toThrow("três medidas");
    expect(() => aplicarEdicao(demo, "demo", base, { tipo: "identidade", valor: {
      ...base.restaurante, avaliacaoGoogleUrl: "http://g.page/r/demo/review",
    } })).toThrow("HTTPS");
  });

  it("recusa arquivos de outro restaurante, inclusive por caminho relativo", async () => {
    const base = await obterDadosPainel(demo, "demo");
    for (const logo of ["/modelos/bistro-aurora/logo.svg", "/modelos/demo/../bistro-aurora/logo.svg"]) {
      expect(() => aplicarEdicao(demo, "demo", base, { tipo: "identidade", valor: { ...base.restaurante, logo } }))
        .toThrow("Use arquivos do restaurante ativo");
    }
  });

  it("descarta cópias locais corrompidas ou de outro restaurante", async () => {
    const base = await obterDadosPainel(demo, "demo");
    const chave = "cardapio3d:painel:v1:demo";
    localStorage.setItem(chave, "não é JSON");
    expect(lerStorePainel(demo, "demo", base, localStorage)).toBe(base);
    localStorage.setItem(chave, JSON.stringify({ ...base, restaurante: { ...base.restaurante, slug: "bistro-aurora" } }));
    expect(lerStorePainel(demo, "demo", base, localStorage)).toBe(base);
  });
});
