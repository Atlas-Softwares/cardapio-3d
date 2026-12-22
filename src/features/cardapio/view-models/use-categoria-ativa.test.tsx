import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { chegouAoFim, DESLOCAMENTO_CATEGORIA_ATIVA, escolherAtiva, useCategoriaAtiva } from "./use-categoria-ativa";

describe("escolherAtiva", () => {
  const linha = DESLOCAMENTO_CATEGORIA_ATIVA;

  it("sem seções: nenhuma ativa", () => {
    expect(escolherAtiva([], linha)).toBeNull();
  });

  it("antes de rolar, a primeira seção é a ativa", () => {
    expect(escolherAtiva([{ ancora: "a", topo: 300 }, { ancora: "b", topo: 900 }], linha)).toBe("a");
  });

  it("a ativa é a última que passou da linha de leitura", () => {
    expect(escolherAtiva([{ ancora: "a", topo: -500 }, { ancora: "b", topo: linha }, { ancora: "c", topo: 600 }], linha)).toBe("b");
  });

  it("no fim da página, a última seção é a ativa mesmo sem chegar à linha", () => {
    const topos = [{ ancora: "a", topo: -900 }, { ancora: "b", topo: -100 }, { ancora: "c", topo: 485 }];
    expect(escolherAtiva(topos, linha)).toBe("b");
    expect(escolherAtiva(topos, linha, true)).toBe("c");
  });
});

/** Define a rolagem da janela e a altura da página (o jsdom não calcula layout). */
function definirRolagem(scrollY: number, innerHeight: number, scrollHeight: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: scrollY });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: innerHeight });
  Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: scrollHeight });
}

describe("chegouAoFim", () => {
  afterEach(() => definirRolagem(0, 768, 0));

  it("verdadeiro só quando rolou até o fim", () => {
    definirRolagem(1956, 844, 2800);
    expect(chegouAoFim()).toBe(true);
    definirRolagem(1000, 844, 2800);
    expect(chegouAoFim()).toBe(false);
  });

  it("página sem rolagem não conta como fim (a primeira segue ativa ao abrir)", () => {
    definirRolagem(0, 844, 600);
    expect(chegouAoFim()).toBe(false);
  });
});

/** Seções de teste com o topo controlado pelo teste. */
const topos: Record<string, number> = {};

/** Mostra a âncora ativa para o teste ler. */
function Sonda({ ancoras }: { /** Âncoras das seções. */ ancoras: string[] }) {
  const ativa = useCategoriaAtiva(ancoras);
  return (
    <>
      {ancoras.map((ancora) => (
        <section key={ancora} id={ancora} />
      ))}
      <output>{ativa ?? "nenhuma"}</output>
    </>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useCategoriaAtiva", () => {
  it("acompanha a rolagem e mede só no quadro seguinte", () => {
    const quadros: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => quadros.push(cb));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { top: topos[this.id] ?? 0 } as DOMRect;
    });
    Object.assign(topos, { entradas: 200, bebidas: 800 });

    render(<Sonda ancoras={["entradas", "bebidas"]} />);
    expect(screen.getByRole("status")).toHaveTextContent("entradas");

    // Rola até "Bebidas" passar da linha; duas rolagens no mesmo quadro = uma medição.
    Object.assign(topos, { entradas: -600, bebidas: 100 });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("scroll"));
    });
    act(() => quadros.splice(0).forEach((cb) => cb(0)));
    expect(screen.getByRole("status")).toHaveTextContent("bebidas");
  });

  it("ao rolar até o fim, a última categoria fica ativa mesmo com o título abaixo da linha", () => {
    const quadros: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => quadros.push(cb));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return { top: topos[this.id] ?? 0 } as DOMRect;
    });
    Object.assign(topos, { entradas: 200, bebidas: 800 });
    render(<Sonda ancoras={["entradas", "bebidas"]} />);
    act(() => quadros.splice(0).forEach((cb) => cb(0)));

    // Como no navegador: a página acabou com o título de "Bebidas" a 485 px do topo.
    Object.assign(topos, { entradas: -400, bebidas: 485 });
    definirRolagem(1956, 844, 2800);
    try {
      act(() => window.dispatchEvent(new Event("scroll")));
      act(() => quadros.splice(0).forEach((cb) => cb(0)));
      expect(screen.getByRole("status")).toHaveTextContent("bebidas");
    } finally {
      definirRolagem(0, 768, 0);
    }
  });

  it("se a busca tira a seção ativa, cai para a primeira da lista nova", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    const { rerender } = render(<Sonda ancoras={["entradas", "bebidas"]} />);
    rerender(<Sonda ancoras={["bebidas"]} />);
    expect(screen.getByRole("status")).toHaveTextContent("bebidas");
  });
});
