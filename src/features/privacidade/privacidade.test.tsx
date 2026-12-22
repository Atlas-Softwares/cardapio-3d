import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listarRestaurantes } from "@/features/cardapio/services/cardapio-service";
import { TEMA_PADRAO } from "@/features/cardapio/models/restaurante";
import type { Restaurante } from "@/features/cardapio/models/restaurante";
import PrivacidadePage from "@/app/privacidade/page";
import { ATUALIZADA_EM, deResponsavel, montarPolitica, nomeResponsavel, RESPONSAVEL_GENERICO } from "./models/politica";
import { PrivacidadeView } from "./views/privacidade-view";
import { RodapeCardapio } from "./views/rodape-cardapio";

// A página lê os restaurantes do banco; aqui o serviço é trocado por um mock.
vi.mock("@/features/cardapio/services/cardapio-service", () => ({ listarRestaurantes: vi.fn() }));

/** Restaurante mínimo para a página (só o que ela usa). */
function restaurante(slug: string, nome: string, primaria = "#123456"): Restaurante {
  return { slug, nome, tema: { ...TEMA_PADRAO, primaria } } as Restaurante;
}

describe("nomeResponsavel", () => {
  it("usa o nome do restaurante quando há um só", () => {
    expect(nomeResponsavel(["Cantina da Praça"])).toBe("Cantina da Praça");
  });

  it("não inventa nome sem restaurante ou com vários", () => {
    expect(nomeResponsavel([])).toBe(RESPONSAVEL_GENERICO);
    expect(nomeResponsavel(["A", "B"])).toBe(RESPONSAVEL_GENERICO);
  });

  it("contrai \"de o\" em \"do\" só no texto genérico", () => {
    expect(deResponsavel(RESPONSAVEL_GENERICO)).toBe("do restaurante que você está visitando");
    expect(deResponsavel("Cantina")).toBe("de Cantina");
  });
});

describe("montarPolitica", () => {
  const politica = montarPolitica(["Cantina da Praça"]);
  const texto = politica.secoes.flatMap((s) => [s.titulo, ...s.paragrafos]).join(" ");

  it("cobre câmera, estatísticas anônimas, cookies, garçom, IP e direitos da LGPD", () => {
    expect(politica.secoes.map((s) => s.id)).toEqual(
      ["quem-cuida", "camera", "estatisticas", "garcom", "abuso", "cookies", "direitos"],
    );
    expect(texto).toContain("Lei 13.709/2018");
    expect(texto).toContain("Nós não gravamos nem recebemos fotos ou vídeos");
    expect(texto).toContain("Não guarda quem você é");
    expect(texto).toContain("cookie de sessão");
    expect(texto).toContain("7 dias");
    expect(texto).toContain("O IP não é guardado");
    expect(texto).toContain("ANPD");
  });

  it("cita o restaurante do banco como responsável", () => {
    expect(politica.responsavel).toBe("Cantina da Praça");
    expect(texto).toContain("Este cardápio digital é de Cantina da Praça");
    expect(texto).toContain("fale com a equipe de Cantina da Praça");
  });

  it("ids de seção são únicos (âncoras da página)", () => {
    const ids = politica.secoes.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("PrivacidadeView", () => {
  it("mostra título, seções com títulos, data e link de volta", () => {
    render(<PrivacidadeView politica={montarPolitica(["Cantina"])} voltarHref="/cantina" />);
    expect(screen.getByRole("heading", { level: 1, name: "Privacidade" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(7);
    const camera = screen.getByRole("region", { name: "Câmera (Ver na minha mesa)" });
    expect(within(camera).getByText(/só abre quando você toca/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/cantina");
    expect(screen.getByText(`Atualizada em ${ATUALIZADA_EM}.`)).toBeInTheDocument();
  });
});

describe("RodapeCardapio", () => {
  it("leva para /privacidade dentro de um rodapé", () => {
    render(<RodapeCardapio />);
    const link = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Privacidade e uso de dados" });
    expect(link).toHaveAttribute("href", "/privacidade");
  });
});

describe("página /privacidade", () => {
  beforeEach(() => vi.mocked(listarRestaurantes).mockReset());

  it("com um restaurante: nome e tema dele, volta para o cardápio dele", async () => {
    vi.mocked(listarRestaurantes).mockResolvedValue([restaurante("cantina", "Cantina da Praça", "#aa0000")]);
    render(await PrivacidadePage());
    expect(screen.getByText(/Este cardápio digital é de Cantina da Praça/)).toBeInTheDocument();
    expect(screen.getByTestId("tema-restaurante").style.getPropertyValue("--marca-primaria")).toBe("#aa0000");
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/cantina");
  });

  it("com vários: texto genérico, tema neutro e volta para o início", async () => {
    vi.mocked(listarRestaurantes).mockResolvedValue([restaurante("a", "A"), restaurante("b", "B")]);
    render(await PrivacidadePage());
    expect(screen.getByText(/Este cardápio digital é do restaurante que você está visitando/)).toBeInTheDocument();
    expect(screen.getByTestId("tema-restaurante").style.getPropertyValue("--marca-primaria")).toBe(TEMA_PADRAO.primaria);
    expect(screen.getByRole("link", { name: "Voltar ao cardápio" })).toHaveAttribute("href", "/");
  });
});
