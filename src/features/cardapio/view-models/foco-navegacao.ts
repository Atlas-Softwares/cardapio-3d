// Foco e posição entre a lista e o detalhe do produto (achados A1 e O1 do teste 4).
// O estado fica no módulo porque a navegação é do lado do cliente: ele dura de um
// toque até a montagem da próxima tela, e um carregamento completo começa sem ele.

/** Card tocado por último: âncora do item da lista e distância do topo da janela. */
let cardAberto: { ancora: string; topo: number } | undefined;

/** Tela que deve receber o foco ao montar, pedida pelo toque que levou até ela. */
let focoPendente: "produto" | "lista" | undefined;

/** Guarda onde o card estava na tela e pede o foco no título do produto. */
export function registrarAberturaDoProduto(ancora: string, topo: number) {
  cardAberto = { ancora, topo };
  focoPendente = "produto";
}

/** Pede o foco no card de origem quando a lista voltar a aparecer. */
export function registrarVoltaAoCardapio() {
  focoPendente = "lista";
}

/** Diz se a tela deve receber o foco agora; o pedido vale uma vez só. */
export function consumirFoco(destino: "produto" | "lista") {
  if (focoPendente !== destino) return false;
  focoPendente = undefined;
  return true;
}

/** Distância do topo que o card tinha ao ser tocado, se for o mesmo card. */
export function topoDoCardAberto(ancora: string) {
  return cardAberto?.ancora === ancora ? cardAberto.topo : undefined;
}

/** Esquece o card e o pedido de foco (isolamento entre testes). */
export function limparFocoNavegacao() {
  cardAberto = undefined;
  focoPendente = undefined;
}
