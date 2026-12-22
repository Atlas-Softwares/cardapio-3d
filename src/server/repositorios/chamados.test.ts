// @vitest-environment node

import "server-only";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TEMA_PADRAO } from "../../features/cardapio/models/restaurante";
import { momentoNoBrasil, type HorarioSemana } from "../../features/horario/models/horario";
import { fecharBanco, obterBanco } from "../db/cliente";
import { gerarTokenMesa } from "../auth/token-mesa";
import { chamadosMesa, restaurantes, tentativasLogin } from "../db/schema";
import {
  atenderChamado, lerConfiguracaoMesas, lerPainelChamados, mesaAceitaChamados, registrarChamado, renovarQrsDasMesas, salvarConfiguracaoMesas,
} from "./chamados";

const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
vi.mock("next/cache", () => cache);
const sessao = vi.hoisted(() => ({ restauranteId: "", negar: false }));
vi.mock("../auth/sessao", () => ({
  exigirAdminDe: vi.fn(async () => {
    if (sessao.negar) throw new Error("Acesso administrativo negado.");
    return { restauranteId: sessao.restauranteId };
  }),
}));

/** Token do QR impresso da mesa (segredo de desenvolvimento nos testes), na versão 1 dos QRs por padrão. */
function t(slug: string, mesa: number | string, versao = 1) {
  return gerarTokenMesa(slug, versao, Number(mesa));
}

/** Requisição sem IP confiável: vale só o limite do restaurante. */
const semIp = new Headers();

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
  await (await obterBanco()).delete(tentativasLogin);
  sessao.restauranteId = casaA;
  sessao.negar = false;
});

afterAll(fecharBanco);

/** Hora "HH:MM" a `delta` minutos de agora (horário de Brasília), dando a volta no dia. */
function horaDaqui(delta: number) {
  const minutos = (momentoNoBrasil(new Date()).minutos + delta + 1440) % 1440;
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** A semana toda com o mesmo turno. */
function semana(abre: string, fecha: string): HorarioSemana {
  return Array(7).fill({ abre, fecha });
}

describe("horário de funcionamento", () => {
  /** Grava o horário da casa B. */
  async function definir(horarios: HorarioSemana | null) {
    await (await obterBanco()).update(restaurantes).set({ horarios }).where(eq(restaurantes.id, casaB));
  }

  it("fora do horário o garçom fica desligado, sem gastar limite; dentro dele chama", async () => {
    try {
      await definir(semana(horaDaqui(120), horaDaqui(180)));
      await expect(mesaAceitaChamados("mesa-b", 1, t("mesa-b", 1))).resolves.toBe(false);
      await expect(registrarChamado("mesa-b", 1, "garcom", t("mesa-b", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
      expect(await (await obterBanco()).select().from(tentativasLogin)).toEqual([]);

      await definir(semana(horaDaqui(-60), horaDaqui(60)));
      await expect(mesaAceitaChamados("mesa-b", 1, t("mesa-b", 1))).resolves.toBe(true);
      await expect(registrarChamado("mesa-b", 1, "garcom", t("mesa-b", 1), semIp)).resolves.toEqual({ tipo: "enviado" });
    } finally {
      await definir(null);
    }
  });

  it("sem horário cadastrado (ou todos os dias fechados) o garçom segue como antes", async () => {
    try {
      await definir(Array(7).fill(null));
      await expect(mesaAceitaChamados("mesa-b", 2, t("mesa-b", 2))).resolves.toBe(true);
    } finally {
      await definir(null);
    }
  });
});

describe("mesaAceitaChamados", () => {
  it("aceita só mesa válida de restaurante publicado e com chamados ligados", async () => {
    await expect(mesaAceitaChamados("mesa-a", 10, t("mesa-a", 10))).resolves.toBe(true);
    await expect(mesaAceitaChamados("mesa-a", "3", t("mesa-a", "3"))).resolves.toBe(true);
    await expect(mesaAceitaChamados("mesa-a", 11, t("mesa-a", 11))).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-a", "0", t("mesa-a", "0"))).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-desligada", 1, t("mesa-desligada", 1))).resolves.toBe(false);
    await expect(mesaAceitaChamados("mesa-oculta", 1, t("mesa-oculta", 1))).resolves.toBe(false);
    await expect(mesaAceitaChamados("nao-existe", 1, t("nao-existe", 1))).resolves.toBe(false);
    // Slug que não é texto no formato público (Server Action chamada à mão) nem chega ao banco.
    await expect(mesaAceitaChamados({ slug: "mesa-a" }, 10, t("mesa-a", 10))).resolves.toBe(false);
    await expect(mesaAceitaChamados("MESA-A", 10, t("MESA-A", 10))).resolves.toBe(false);
    await expect(registrarChamado(["mesa-a"], 4, "garcom", t("mesa-a", 4), semIp)).resolves.toEqual({ tipo: "indisponivel" });
  });
});

describe("registrarChamado", () => {
  it("grava o chamado e recusa repetir antes de 1 minuto na mesma mesa", async () => {
    await expect(registrarChamado("mesa-a", 4, "garcom", t("mesa-a", 4), semIp)).resolves.toEqual({ tipo: "enviado" });
    // Mesmo motivo ainda aberto.
    const repetido = await registrarChamado("mesa-a", 4, "garcom", t("mesa-a", 4), semIp);
    expect(repetido).toMatchObject({ tipo: "aberto" });
    expect(repetido.tipo === "aberto" && repetido.espera).toBeGreaterThan(55_000);
    // Outro motivo, mas dentro do intervalo da mesa.
    await expect(registrarChamado("mesa-a", 4, "conta", t("mesa-a", 4), semIp)).resolves.toMatchObject({ tipo: "aguarde" });
    // Outra mesa e outro restaurante não são afetados.
    await expect(registrarChamado("mesa-a", 5, "conta", t("mesa-a", 5), semIp)).resolves.toEqual({ tipo: "enviado" });
    await expect(registrarChamado("mesa-b", 4, "garcom", t("mesa-b", 4), semIp)).resolves.toEqual({ tipo: "enviado" });
  });

  it("libera outro motivo depois do intervalo, mas mantém 1 aberto por mesa e motivo", async () => {
    await registrarChamado("mesa-a", 2, "garcom", t("mesa-a", 2), semIp);
    await envelhecer(casaA, 61);
    await expect(registrarChamado("mesa-a", 2, "conta", t("mesa-a", 2), semIp)).resolves.toEqual({ tipo: "enviado" });
    await envelhecer(casaA, 61);
    await expect(registrarChamado("mesa-a", 2, "garcom", t("mesa-a", 2), semIp)).resolves.toEqual({ tipo: "aberto", espera: 0 });
  });

  it("recusa mesa, motivo ou restaurante inválidos sem gravar nada", async () => {
    await expect(registrarChamado("mesa-a", 11, "garcom", t("mesa-a", 11), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-a", "1.5", "garcom", t("mesa-a", "1.5"), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-a", 1, "sobremesa", t("mesa-a", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-desligada", 1, "garcom", t("mesa-desligada", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("mesa-oculta", 1, "garcom", t("mesa-oculta", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(registrarChamado("nao-existe", 1, "garcom", t("nao-existe", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    expect(await (await obterBanco()).select().from(chamadosMesa)).toHaveLength(0);
  });

  it("serializa chamados simultâneos da mesma mesa", async () => {
    const resultados = await Promise.all([
      registrarChamado("mesa-a", 7, "garcom", t("mesa-a", 7), semIp), registrarChamado("mesa-a", 7, "garcom", t("mesa-a", 7), semIp), registrarChamado("mesa-a", 7, "conta", t("mesa-a", 7), semIp),
    ]);
    expect(resultados.filter((resultado) => resultado.tipo === "enviado")).toHaveLength(1);
  });
});

describe("painel de chamados", () => {
  it("lista só os abertos do restaurante da sessão, do mais antigo ao mais novo", async () => {
    await registrarChamado("mesa-a", 1, "garcom", t("mesa-a", 1), semIp);
    await envelhecer(casaA, 120);
    await registrarChamado("mesa-a", 2, "conta", t("mesa-a", 2), semIp);
    await registrarChamado("mesa-b", 1, "garcom", t("mesa-b", 1), semIp);
    const painel = await lerPainelChamados("mesa-a");
    expect(painel.configuracao).toEqual({ quantidade: 10, habilitado: true });
    expect(painel.chamados.map(({ mesa, motivo }) => [mesa, motivo])).toEqual([[1, "garcom"], [2, "conta"]]);
    expect(typeof painel.chamados[0].criado).toBe("number");
  });

  it("marca como atendido só um chamado aberto do próprio restaurante", async () => {
    await registrarChamado("mesa-a", 1, "garcom", t("mesa-a", 1), semIp);
    await registrarChamado("mesa-b", 1, "garcom", t("mesa-b", 1), semIp);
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
    await expect(lerConfiguracaoMesas("mesa-a")).resolves.toEqual({ quantidade: 25, habilitado: false, versaoQr: 1 });
    await expect(registrarChamado("mesa-a", 1, "garcom", t("mesa-a", 1), semIp)).resolves.toEqual({ tipo: "indisponivel" });
    await expect(salvarConfiguracaoMesas("mesa-a", { quantidade: 1000, habilitado: true })).rejects.toThrow("1 a 999");
    await expect(salvarConfiguracaoMesas("mesa-a", { quantidade: 5, habilitado: "sim" as unknown as boolean })).rejects.toThrow();
    await salvarConfiguracaoMesas("mesa-a", { quantidade: 10, habilitado: true });
    sessao.negar = true;
    await expect(lerPainelChamados("mesa-a")).rejects.toThrow("negado");
    await expect(atenderChamado("mesa-a", crypto.randomUUID())).rejects.toThrow("negado");
  });
});

describe("proteção dos chamados públicos", () => {
  it("sem o token do QR (ou com o de outra mesa) a mesa não aceita chamados e nada é gravado", async () => {
    for (const token of [undefined, "", "x".repeat(22), t("mesa-a", 5), t("mesa-b", 4)]) {
      await expect(mesaAceitaChamados("mesa-a", 4, token)).resolves.toBe(false);
      await expect(registrarChamado("mesa-a", 4, "garcom", token, semIp)).resolves.toEqual({ tipo: "indisponivel" });
    }
    expect(await (await obterBanco()).select().from(chamadosMesa)).toEqual([]);
    // Token recusado não gasta o limite do restaurante.
    expect(await (await obterBanco()).select().from(tentativasLogin)).toEqual([]);
  });

  it("limita o restaurante por minuto e devolve a espera da janela", async () => {
    for (let mesa = 1; mesa <= 10; mesa++) {
      await expect(registrarChamado("mesa-a", mesa, "garcom", t("mesa-a", mesa), semIp)).resolves.toEqual({ tipo: "enviado" });
    }
    // Esgota o contador do restaurante (30 por minuto) sem esperar o relógio.
    await (await obterBanco()).update(tentativasLogin).set({ total: 30 })
      .where(eq(tentativasLogin.chave, `chamado:restaurante:${casaA}`));
    await (await obterBanco()).delete(chamadosMesa);
    const recusado = await registrarChamado("mesa-a", 1, "conta", t("mesa-a", 1), semIp);
    expect(recusado).toMatchObject({ tipo: "aguarde" });
    expect(recusado.tipo === "aguarde" && recusado.espera).toBeGreaterThan(0);
    expect(await (await obterBanco()).select().from(chamadosMesa)).toEqual([]);
    // Outro restaurante segue normal.
    await expect(registrarChamado("mesa-b", 1, "garcom", t("mesa-b", 1), semIp)).resolves.toEqual({ tipo: "enviado" });
  });

  it("limita cada IP confiável, sem guardar o IP em claro", async () => {
    vi.stubEnv("LOGIN_IP_HEADER", "x-cliente-ip");
    try {
      const cliente = new Headers({ "x-cliente-ip": "192.0.2.10" });
      for (let mesa = 1; mesa <= 6; mesa++) {
        await expect(registrarChamado("mesa-a", mesa, "garcom", t("mesa-a", mesa), cliente)).resolves.toEqual({ tipo: "enviado" });
      }
      await expect(registrarChamado("mesa-a", 7, "garcom", t("mesa-a", 7), cliente)).resolves.toMatchObject({ tipo: "aguarde" });
      await expect(registrarChamado("mesa-a", 7, "garcom", t("mesa-a", 7), new Headers({ "x-cliente-ip": "192.0.2.11" })))
        .resolves.toEqual({ tipo: "enviado" });
      const chaves = (await (await obterBanco()).select().from(tentativasLogin)).map(({ chave }) => chave).join();
      expect(chaves).not.toContain("192.0.2.10");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("restaurante sem chamados não cria contador", async () => {
    await expect(registrarChamado("mesa-desligada", 1, "garcom", t("mesa-desligada", 1), semIp))
      .resolves.toEqual({ tipo: "indisponivel" });
    expect(await (await obterBanco()).select().from(tentativasLogin)).toEqual([]);
  });
});

describe("novos QRs por restaurante", () => {
  it("só o restaurante da sessão troca de versão: os cartões dele param, os dos outros seguem", async () => {
    const banco = await obterBanco();
    try {
      expect(await renovarQrsDasMesas("mesa-a")).toBe(2);
      expect(cache.updateTag).toHaveBeenCalledWith("restaurante:mesa-a");
      expect(await lerConfiguracaoMesas("mesa-a")).toMatchObject({ versaoQr: 2 });
      // O cartão impresso (versão 1) deixa de valer, inclusive para chamar.
      expect(await mesaAceitaChamados("mesa-a", 3, t("mesa-a", 3))).toBe(false);
      expect(await registrarChamado("mesa-a", 3, "garcom", t("mesa-a", 3), semIp)).toEqual({ tipo: "indisponivel" });
      expect(await mesaAceitaChamados("mesa-a", 3, t("mesa-a", 3, 2))).toBe(true);
      expect(await registrarChamado("mesa-a", 3, "garcom", t("mesa-a", 3, 2), semIp)).toEqual({ tipo: "enviado" });
      // O outro restaurante continua com os cartões da versão 1.
      expect(await mesaAceitaChamados("mesa-b", 2, t("mesa-b", 2))).toBe(true);
      // Token recusado não gastou o limite do restaurante: só o chamado enviado contou.
      const [contador] = await banco.select().from(tentativasLogin).where(eq(tentativasLogin.chave, `chamado:restaurante:${casaA}`));
      expect(contador.total).toBe(1);
    } finally {
      await banco.update(restaurantes).set({ versaoQr: 1 }).where(eq(restaurantes.id, casaA));
    }
  });

  it("sem permissão no restaurante não troca a versão", async () => {
    sessao.negar = true;
    await expect(renovarQrsDasMesas("mesa-a")).rejects.toThrow("Acesso administrativo negado.");
    const [linha] = await (await obterBanco()).select({ versaoQr: restaurantes.versaoQr }).from(restaurantes).where(eq(restaurantes.id, casaA));
    expect(linha.versaoQr).toBe(1);
  });
});
