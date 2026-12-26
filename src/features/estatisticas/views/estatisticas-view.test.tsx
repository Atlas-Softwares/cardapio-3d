import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EstatisticasPrato } from "../models/estatisticas";
import { EstatisticasView } from "./estatisticas-view";

const acoes = vi.hoisted(() => ({ consultarEstatisticas: vi.fn() }));
vi.mock("../services/acoes-estatisticas", () => acoes);

/** Linha de prato com contadores padrão zerados. */
function prato(nome: string, dados: Partial<EstatisticasPrato>): EstatisticasPrato {
  return { produtoId: nome, nome, visualizacoes: 0, aberturas3d: 0, toquesAr: 0, arIndisponivel: 0, arFalhou: 0, ...dados };
}

const pratos = [
  prato("Abacate", { visualizacoes: 40, aberturas3d: 10, toquesAr: 4, arIndisponivel: 2, arFalhou: 1 }),
  prato("Burger", { visualizacoes: 10, aberturas3d: 8, toquesAr: 6 }),
  prato("Café", { visualizacoes: 0, aberturas3d: 0, toquesAr: 0 }),
];

/** Nomes dos pratos na ordem da lista. */
const ordemNaLista = () => within(screen.getByRole("region", { name: "Por prato" }))
  .getAllByRole("heading", { level: 4 }).map((titulo) => titulo.textContent);

beforeEach(() => acoes.consultarEstatisticas.mockReset());

describe("EstatisticasView", () => {
  it("carrega 7 dias, mostra totais com a taxa geral e foca o título", async () => {
    acoes.consultarEstatisticas.mockResolvedValue(pratos);
    render(<EstatisticasView restaurante="demo" />);
    expect(screen.getByRole("heading", { name: "Estatísticas" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando estatísticas…");
    const totais = await screen.findByRole("region", { name: "Totais dos últimos 7 dias" });
    expect(acoes.consultarEstatisticas).toHaveBeenCalledWith("demo", 7);
    expect(within(totais).getByText("50")).toBeInTheDocument();
    expect(within(totais).getByText("36%")).toBeInTheDocument();
    expect(totais).toHaveTextContent("AR indisponível em 2 registros.");
    expect(screen.getByRole("button", { name: "Últimos 7 dias" })).toHaveAttribute("aria-pressed", "true");
  });

  it("ordena por visualizações, taxa, toques e nome; prato sem visitas tem taxa '—'", async () => {
    acoes.consultarEstatisticas.mockResolvedValue(pratos);
    render(<EstatisticasView restaurante="demo" />);
    await screen.findByRole("region", { name: "Por prato" });
    expect(ordemNaLista()).toEqual(["Abacate", "Burger", "Café"]);
    const ordenar = screen.getByRole("combobox", { name: "Ordenar por" });
    fireEvent.change(ordenar, { target: { value: "taxa" } });
    expect(ordemNaLista()).toEqual(["Burger", "Abacate", "Café"]);
    fireEvent.change(ordenar, { target: { value: "toquesAr" } });
    expect(ordemNaLista()).toEqual(["Burger", "Abacate", "Café"]);
    fireEvent.change(ordenar, { target: { value: "nome" } });
    expect(ordemNaLista()).toEqual(["Abacate", "Burger", "Café"]);
    const cafe = screen.getByRole("heading", { name: "Café" }).closest("li")!;
    expect(within(cafe).getByText("—")).toBeInTheDocument();
  });

  it("baixa a planilha CSV dos pratos carregados, sem nova consulta", async () => {
    acoes.consultarEstatisticas.mockResolvedValue(pratos);
    const criar = vi.fn((blob: Blob) => { void blob; return "blob:planilha"; });
    const revogar = vi.fn();
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: revogar });
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toMatch(/^estatisticas-demo-7-dias-\d{4}-\d{2}-\d{2}\.csv$/);
      expect(this.href).toBe("blob:planilha");
    });
    render(<EstatisticasView restaurante="demo" />);
    fireEvent.click(await screen.findByRole("button", { name: "Baixar planilha (CSV)" }));
    expect(clique).toHaveBeenCalledTimes(1);
    const texto = await (criar.mock.calls[0][0] as Blob).text();
    expect(texto).toContain("Prato;Visualizações");
    expect(acoes.consultarEstatisticas).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(revogar).toHaveBeenCalledWith("blob:planilha"));
    // Confirmação para quem não vê a barra de downloads (região de status anunciada).
    expect(screen.getByText(/^Planilha baixada: estatisticas-demo-7-dias-.*\.csv\. Procure na pasta de downloads\.$/)).toHaveAttribute("role", "status");
    clique.mockRestore();
  });

  it("sem prato cadastrado, pede o cadastro", async () => {
    acoes.consultarEstatisticas.mockResolvedValue([]);
    render(<EstatisticasView restaurante="demo" />);
    expect(await screen.findByText("Cadastre pratos para ver as estatísticas.")).toBeInTheDocument();
  });

  it("troca para 30 dias e mostra o estado vazio quando nenhum prato teve uso", async () => {
    acoes.consultarEstatisticas.mockResolvedValueOnce(pratos).mockResolvedValueOnce([prato("Abacate", {}), prato("Burger", {})]);
    render(<EstatisticasView restaurante="demo" />);
    await screen.findByRole("region", { name: "Totais dos últimos 7 dias" });
    fireEvent.click(screen.getByRole("button", { name: "Últimos 30 dias" }));
    expect(await screen.findByText("Ainda não há dados nesse período.")).toBeInTheDocument();
    expect(acoes.consultarEstatisticas).toHaveBeenLastCalledWith("demo", 30);
    expect(screen.getByRole("button", { name: "Últimos 30 dias" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("region", { name: "Por prato" })).toBeNull();
  });

  it("no erro, avisa e tenta de novo", async () => {
    acoes.consultarEstatisticas.mockRejectedValueOnce(new Error("rede")).mockResolvedValueOnce(pratos);
    render(<EstatisticasView restaurante="demo" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar as estatísticas.");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(await screen.findByRole("region", { name: "Por prato" })).toBeInTheDocument();
    expect(acoes.consultarEstatisticas).toHaveBeenCalledTimes(2);
  });
});
