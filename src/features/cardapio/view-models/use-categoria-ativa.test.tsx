import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DESLOCAMENTO_CATEGORIA_ATIVA, escolherAtiva, useCategoriaAtiva } from "./use-categoria-ativa";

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

  it("se a busca tira a seção ativa, cai para a primeira da lista nova", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    const { rerender } = render(<Sonda ancoras={["entradas", "bebidas"]} />);
    rerender(<Sonda ancoras={["bebidas"]} />);
    expect(screen.getByRole("status")).toHaveTextContent("bebidas");
  });
});
