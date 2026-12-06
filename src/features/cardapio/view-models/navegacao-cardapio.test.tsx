import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ancoraDoProduto, atualizarFiltroNaUrl, comFiltroDoCardapio, useFiltroDaUrl, useRestaurarCard } from "./navegacao-cardapio";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

it("codifica a busca e mantém a consulta e a âncora do destino", () => {
  const ancora = ancoraDoProduto("/cantina/feijao");
  const href = `/cantina?origem=mesa&3d=1#${ancora}`;
  expect(ancora).toBe("produto-feijao");
  expect(comFiltroDoCardapio(href, "Feijão & arroz", true))
    .toBe("/cantina?origem=mesa&3d=1&q=Feij%C3%A3o+%26+arroz#produto-feijao");
  expect(comFiltroDoCardapio(href, "", false)).toBe("/cantina?origem=mesa#produto-feijao");
  expect(comFiltroDoCardapio("/cantina?q=feijao&3d=1", "", false)).toBe("/cantina");
});

it("reflete filtros locais e mudanças de histórico sem acrescentar uma entrada", () => {
  history.replaceState(null, "", "/cantina?origem=mesa#produto-feijao");
  const totalEntradas = history.length;
  const { result, unmount } = renderHook(useFiltroDaUrl);
  expect(result.current).toEqual({ busca: "", so3d: false, dietas: [] });
  act(() => atualizarFiltroNaUrl("feijão", true));
  expect(location.search).toBe("?origem=mesa&q=feij%C3%A3o&3d=1");
  expect(location.hash).toBe("");
  expect(history.length).toBe(totalEntradas);
  expect(result.current).toEqual({ busca: "feijão", so3d: true, dietas: [] });

  act(() => {
    history.replaceState(null, "", "/cantina?q=arroz&3d=0#pratos");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(result.current).toEqual({ busca: "arroz", so3d: false, dietas: [] });
  act(() => atualizarFiltroNaUrl("", false));
  expect(location.pathname + location.search + location.hash).toBe("/cantina#pratos");
  const remover = vi.spyOn(window, "removeEventListener");
  unmount();
  expect(remover).toHaveBeenCalledWith("popstate", expect.any(Function));
  expect(remover).toHaveBeenCalledWith("filtro-cardapio", expect.any(Function));
});

it("pré-renderiza o cardápio com os filtros vazios", () => {
  history.replaceState(null, "", "/cantina?q=feijao&3d=1");

  /** Exibe o estado usado na renderização pública. */
  function Filtros() {
    const { busca, so3d } = useFiltroDaUrl();
    return <span>{busca || "Todos"} {so3d ? "Em 3D" : "Sem filtro 3D"}</span>;
  }

  const html = renderToString(<Filtros />);
  expect(html).toContain("Todos");
  expect(html).toContain("Sem filtro 3D");
  expect(html).not.toContain("feijao");
});

it("agenda a rolagem só para âncoras de produto e cancela o quadro quando os filtros mudam", () => {
  const rolar = vi.fn();
  const card = document.createElement("li");
  card.id = "produto-feijao";
  card.scrollIntoView = rolar;
  document.body.append(card);
  const agendar = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(17);
  const cancelar = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  history.replaceState(null, "", "/cantina#pratos");
  const { rerender, unmount } = renderHook(({ busca }) => useRestaurarCard(busca, false), { initialProps: { busca: "" } });
  try {
    expect(agendar).not.toHaveBeenCalled();
    history.replaceState(null, "", "/cantina#produto-feijao");
    rerender({ busca: "feijao" });
    expect(agendar).toHaveBeenCalledOnce();
    expect(rolar).not.toHaveBeenCalled();
    agendar.mock.calls[0][0](0);
    expect(rolar).toHaveBeenCalledOnce();
    rerender({ busca: "arroz" });
    expect(cancelar).toHaveBeenCalledWith(17);
  } finally {
    unmount();
    card.remove();
  }
});

it("leva as dietas na URL, em ordem canônica, e ignora valores desconhecidos", () => {
  expect(comFiltroDoCardapio("/cantina#produto-feijao", "", false, ["vegano", "sem-gluten"]))
    .toBe("/cantina?dieta=vegano%2Csem-gluten#produto-feijao");
  expect(comFiltroDoCardapio("/cantina?dieta=vegano", "", false, [])).toBe("/cantina");
  history.replaceState(null, "", "/cantina?dieta=sem-gluten,paleo,vegano");
  const { result } = renderHook(useFiltroDaUrl);
  expect(result.current.dietas).toEqual(["vegano", "sem-gluten"]);
  act(() => atualizarFiltroNaUrl("pão", true, ["sem-lactose"]));
  expect(location.search).toBe("?dieta=sem-lactose&q=p%C3%A3o&3d=1");
  expect(result.current).toEqual({ busca: "pão", so3d: true, dietas: ["sem-lactose"] });
});
