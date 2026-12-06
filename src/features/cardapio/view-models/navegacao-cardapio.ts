import { useEffect, useSyncExternalStore } from "react";
import { DIETAS, opcoesAlimentares, type Dieta } from "../models/alimentacao";
import { consumirFoco, topoDoCardAberto } from "./foco-navegacao";

const MUDANCA = "filtro-cardapio";

/** Acrescenta os filtros ao destino antes de uma eventual âncora. */
export function comFiltroDoCardapio(href: string, busca: string, so3d: boolean, dietas: readonly Dieta[] = []) {
  const [caminho, ancora] = href.split("#");
  const [rota, consulta] = caminho.split("?");
  const params = new URLSearchParams(consulta);
  if (busca) params.set("q", busca);
  else params.delete("q");
  if (so3d) params.set("3d", "1");
  else params.delete("3d");
  if (dietas.length) params.set("dieta", dietas.join(","));
  else params.delete("dieta");
  const query = params.toString();
  return rota + (query ? "?" + query : "") + (ancora ? "#" + ancora : "");
}

/** Identifica o card pelo slug público que compõe seu link. */
export function ancoraDoProduto(href: string) {
  return "produto-" + href.split("/").at(-1);
}

/** Atualiza a entrada de histórico atual sem navegar nem consultar o servidor. */
export function atualizarFiltroNaUrl(busca: string, so3d: boolean, dietas: readonly Dieta[] = []) {
  const { pathname, search, hash } = window.location;
  const ancora = hash.startsWith("#produto-") ? "" : hash;
  window.history.replaceState(null, "", comFiltroDoCardapio(pathname + search + ancora, busca, so3d, dietas));
  window.dispatchEvent(new Event(MUDANCA));
}

/** Observa alterações locais e a navegação Voltar/Avançar. */
function observarUrl(avisar: () => void) {
  window.addEventListener("popstate", avisar);
  window.addEventListener(MUDANCA, avisar);
  return () => {
    window.removeEventListener("popstate", avisar);
    window.removeEventListener(MUDANCA, avisar);
  };
}

/** Consulta atual no navegador. */
function consultaAtual() {
  return window.location.search;
}

/** A página pré-renderizada mostra todo o cardápio. */
function consultaEstatica() {
  return "";
}

/** Restaura filtros da URL sem tornar dinâmica a renderização do servidor. */
export function useFiltroDaUrl() {
  const params = new URLSearchParams(useSyncExternalStore(observarUrl, consultaAtual, consultaEstatica));
  return {
    busca: params.get("q") ?? "",
    so3d: params.get("3d") === "1",
    dietas: opcoesAlimentares(DIETAS, (params.get("dieta") ?? "").split(",")),
  };
}

/**
 * Restaura o card após a hidratação, quando a lista filtrada já está no DOM: volta à
 * mesma distância do topo em que ele estava ao ser tocado (sem esse registro, alinha o
 * card ao topo) e, na volta pelo link "Cardápio", devolve o foco ao card.
 */
export function useRestaurarCard(busca: string, so3d: boolean, selecaoDietas = "") {
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#produto-")) return;
    const quadro = requestAnimationFrame(() => {
      const card = document.getElementById(hash.slice(1));
      if (!card) return;
      const topo = topoDoCardAberto(card.id);
      if (topo === undefined) card.scrollIntoView?.();
      else window.scrollBy(0, card.getBoundingClientRect().top - topo);
      // O nome acessível do link é o card inteiro: nome, descrição, preço e selo.
      if (consumirFoco("lista")) card.querySelector("a")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(quadro);
  }, [busca, so3d, selecaoDietas]);
}
