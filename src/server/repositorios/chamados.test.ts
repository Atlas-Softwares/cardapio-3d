// @vitest-environment node

import "server-only";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { fecharBanco, obterBanco } from "../db/cliente";
import { chamadosMesa, restaurantes } from "../db/schema";
import {
  atenderChamado, lerConfiguracaoMesas, lerPainelChamados, mesaAceitaChamados, registrarChamado, salvarConfiguracaoMesas,
} from "./chamados";

const sessao = vi.hoisted(() => ({ restauranteId: "", negar: false }));
vi.mock("../auth/sessao", () => ({
  exigirAdminDe: vi.fn(async () => {
    if (sessao.negar) throw new Error("Acesso administrativo negado.");
    return { restauranteId: sessao.restauranteId };
  }),
}));

let casaA: string;
let casaB: string;

/** Volta a criação dos chamados de uma mesa no tempo, para simular o intervalo vencido. */
async function envelhecer(restauranteId: string, segundos: number) {
  const banco = await obterBanco();
  const linhas = await banco.select().from(chamadosMesa).where(eq(chamadosMesa.restauranteId, restauranteId));
  for (const linha of linhas) {
    await banco.update(chamadosMesa).set({ criado: new Date(linha.criado.getTime() - segundos * 1000) })
      .where(eq(chamadosMesa.id, linha.id));
  }
}

beforeAll(async () => {
  const banco = await obterBanco();
  const identidade = { nome: "Casa", logoUrl: "/logo.svg", tema: TEMA_PADRAO, avaliacaoGoogleUrl: null };
  const [a, b] = await banco.insert(restaurantes).values([
    { ...identidade, slug: "mesa-a", publicado: true, quantidadeMesas: 10, chamadosHabilitados: true },
    { ...identidade, slug: "mesa-b", publicado: true, quantidadeMesas: 5, chamadosHabilitados: true },
    { ...identidade, slug: "mesa-desligada", publicado: true, quantidadeMesas: 5 },
    { ...identidade, slug: "mesa-oculta", publicado: false, quantidadeMesas: 5, chamadosHabilitados: true },
  ]).returning();
  casaA = a.id;
  casaB = b.id;
});

beforeEach(async () => {
  await (await obterBanco()).delete(chamadosMesa);
  sessao.restauranteId = casaA;
  sessao.negar = false;
});

afterAll(fecharBanco);

describe("mesaAceitaChamados", () => {
  it("aceita só mesa válida de restaurante publicado e com chamados ligados", async () => {
    await expect(mesaAceitaChamados("mesa-a", 10)).resolves.toBe(true);
    await expect(mesaAceitaChamados("mesa-a", "3")).resolves.toBe(true);
    await expect(mesaAceitaChamados("mesa-a", 11)).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-a", "0")).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-desligada", 1)).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-oculta", 1)).resolves.toBe(false);
    await expect(mesaAceitaChamados("nao-existe", 1)).resolves.toBe(false);
  });
});

describe("registrarChamado", () => {
  it("grava o chamado e recusa repetir antes de 1 minuto na mesma mesa", async () => {
    await expect(registrarChamado("mesa-a", 4, "garcom")).resolves.toEqual({ tipo: "enviado" });
    // Mesmo motivo ainda aberto.
    const repetido = await registrarChamado("mesa-a", 4, "garcom");
    expect(repetido).toMatchObject({ tipo: "aberto" });
    expect(repetido.tipo === "aberto" && repetido.espera).toBeGreaterThan(55_000);
    // Outro motivo, mas dentro do intervalo da mesa.
    await expect(registrarChamado("mesa-a", 4, "conta")).resolves.toMatchObject({ tipo: "aguarde" });
    // Outra mesa e outro restaurante não são afetados.
    await expect(registrarChamado("mesa-a", 5, "conta")).resolves.toEqual({ tipo: "enviado" });
    await expect(registrarChamado("mesa-b", 4, "garcom")).resolves.toEqual({ tipo: "enviado" });
  });

  it("libera outro motivo depois do intervalo, mas mantém 1 aberto por mesa e motivo", async () => {
    await registrarChamado("mesa-a", 2, "garcom");
    await envelhecer(casaA, 61);
    await expect(registrarChamado("mesa-a", 2, "conta")).resolves.toEqual({ tipo: "enviado" });
    await envelhecer(casaA, 61);
    await expect(registrarChamado("mesa-a", 2, "garcom")).resolves.toEqual({ tipo: "aberto", espera: 0 });
  });

  it("recusa mesa, motivo ou restaurante inválidos sem gravar nada", async () => {
    await expect(registrarChamado("mesa-a", 11, "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-a", "1.5", "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-a", 1, "sobremesa")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-desligada", 1, "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-oculta", 1, "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("nao-existe", 1, "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    expect(await (await obterBanco()).select().from(chamadosMesa)).toHaveLength(0);
  });

  it("serializa chamados simultâneos da mesma mesa", async () => {
    const resultados = await Promise.all([
      registrarChamado("mesa-a", 7, "garcom"), registrarChamado("mesa-a", 7, "garcom"), registrarChamado("mesa-a", 7, "conta"),
    ]);
    expect(resultados.filter((resultado) => resultado.tipo === "enviado")).toHaveLength(1);
  });
});

describe("painel de chamados", () => {
  it("lista só os abertos do restaurante da sessão, do mais antigo ao mais novo", async () => {
    await registrarChamado("mesa-a", 1, "garcom");
    await envelhecer(casaA, 120);
    await registrarChamado("mesa-a", 2, "conta");
    await registrarChamado("mesa-b", 1, "garcom");
    const painel = await lerPainelChamados("mesa-a");
    expect(painel.configuracao).toEqual({ quantidade: 10, habilitado: true });
    expect(painel.chamados.map(({ mesa, motivo }) => [mesa, motivo])).toEqual([[1, "garcom"], [2, "conta"]]);
    expect(typeof painel.chamados[0].criado).toBe("number");
  });

  it("marca como atendido só um chamado aberto do próprio restaurante", async () => {
    await registrarChamado("mesa-a", 1, "garcom");
    await registrarChamado("mesa-b", 1, "garcom");
    const [deA] = (await lerPainelChamados("mesa-a")).chamados;
    sessao.restauranteId = casaB;
    const [deB] = (await lerPainelChamados("mesa-b")).chamados;
    // A sessão de B não atende o chamado de A.
    await expect(atenderChamado("mesa-b", deA.id)).resolves.toBe(false);
    await expect(atenderChamado("mesa-b", "nao-e-uuid")).resolves.toBe(false);
    await expect(atenderChamado("mesa-b", deB.id)).resolves.toBe(true);
    await expect(atenderChamado("mesa-b", deB.id)).resolves.toBe(false);
    expect((await lerPainelChamados("mesa-b")).chamados).toHaveLength(0);
    sessao.restauranteId = casaA;
    expect((await lerPainelChamados("mesa-a")).chamados).toHaveLength(1);
  });

  it("salva a configuração validada e exige a sessão do restaurante", async () => {
    await salvarConfiguracaoMesas("mesa-a", { quantidade: 25, habilitado: false });
    await expect(lerConfiguracaoMesas("mesa-a")).resolves.toEqual({ quantidade: 25, habilitado: false });
    await expect(registrarChamado("mesa-a", 1, "garcom")).resolves.toEqual({ tipo: "indisponivel" });
    await expect(salvarConfiguracaoMesas("mesa-a", { quantidade: 1000, habilitado: true })).rejects.toThrow("1 a 999");
    await expect(salvarConfiguracaoMesas("mesa-a", { quantidade: 5, habilitado: "sim" as unknown as boolean })).rejects.toThrow();
    await salvarConfiguracaoMesas("mesa-a", { quantidade: 10, habilitado: true });
    sessao.negar = true;
    await expect(lerPainelChamados("mesa-a")).rejects.toThrow("negado");
    await expect(atenderChamado("mesa-a", crypto.randomUUID())).rejects.toThrow("negado");
  });
});
