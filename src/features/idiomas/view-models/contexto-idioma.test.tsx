import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHAVE_IDIOMA_ABA, type IdiomaExtra } from "../models/idiomas";
import { ProvedorIdioma, useIdioma } from "./contexto-idioma";

/** Mostra o idioma atual e um texto do dicionário, e expõe a troca para o teste. */
function Sonda({ aoMontar }: { /** Recebe a função de troca. */ aoMontar?: (trocar: ReturnType<typeof useIdioma>["trocar"]) => void }) {
  const { idioma, t, trocar } = useIdioma();
  aoMontar?.(trocar);
  return <p data-testid="sonda">{idioma}|{t.cardapio.verCompleto}</p>;
}

/** Renderiza a sonda dentro do provedor com os idiomas ligados. */
function montar(habilitados: IdiomaExtra[] = ["en", "es"], aoMontar?: Parameters<typeof Sonda>[0]["aoMontar"]) {
  return render(<ProvedorIdioma habilitados={habilitados}><Sonda aoMontar={aoMontar} /></ProvedorIdioma>);
}

/** Põe a URL da página (com ou sem ?lang). */
function irPara(endereco: string) {
  window.history.replaceState(null, "", endereco);
}

beforeEach(() => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["pt-BR"]);
  sessionStorage.clear();
  irPara("/demo");
});

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.lang = "";
});

describe("ProvedorIdioma", () => {
  it("fora do provedor, tudo em português", () => {
    render(<Sonda />);
    expect(screen.getByTestId("sonda")).toHaveTextContent("pt|Ver cardápio completo");
  });

  it("?lang ligado aplica o idioma, marca o lang e lembra na aba", () => {
    irPara("/demo?lang=en");
    const { container } = montar();
    expect(screen.getByTestId("sonda")).toHaveTextContent("en|See full menu");
    expect(container.querySelector("div[lang]")).toHaveAttribute("lang", "en");
    expect(document.documentElement.lang).toBe("en");
    expect(sessionStorage.getItem(CHAVE_IDIOMA_ABA)).toBe("en");
  });

  it("sem ?lang, usa o idioma guardado na aba", () => {
    sessionStorage.setItem(CHAVE_IDIOMA_ABA, "es");
    montar();
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^es\|/);
  });

  it("sem escolha, segue o navegador; idioma desligado fica em português", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["es-AR"]);
    const { unmount } = montar();
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^es\|/);
    unmount();
    montar(["en"]);
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^pt\|/);
  });

  it("?lang de idioma desligado não é guardado", () => {
    irPara("/demo?lang=es");
    montar(["en"]);
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^pt\|/);
    expect(sessionStorage.getItem(CHAVE_IDIOMA_ABA)).toBeNull();
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("trocar aplica, guarda na aba e tira o ?lang da URL", () => {
    irPara("/demo?lang=en&mesa=3");
    let trocar: ReturnType<typeof useIdioma>["trocar"] = () => {};
    montar(["en", "es"], (funcao) => { trocar = funcao; });
    act(() => trocar("es"));
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^es\|/);
    expect(sessionStorage.getItem(CHAVE_IDIOMA_ABA)).toBe("es");
    expect(window.location.search).toBe("?mesa=3");
  });

  it("devolve o lang anterior da página ao sair do cardápio", () => {
    document.documentElement.lang = "pt-BR";
    irPara("/demo?lang=es");
    const { unmount } = montar();
    expect(document.documentElement.lang).toBe("es");
    unmount();
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("navegador que bloqueia o armazenamento ainda troca o idioma na página", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("bloqueado"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("bloqueado"); });
    let trocar: ReturnType<typeof useIdioma>["trocar"] = () => {};
    montar(["en"], (funcao) => { trocar = funcao; });
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^pt\|/);
    act(() => trocar("en"));
    expect(screen.getByTestId("sonda")).toHaveTextContent(/^en\|/);
    // Volta ao português para a escolha em memória não vazar para os outros testes.
    act(() => trocar("pt"));
  });
});
