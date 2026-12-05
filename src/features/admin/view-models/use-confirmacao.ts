"use client";

// Confirmação antes de excluir (docs/DESIGN.md, seção 7, item 4; auditoria A2):
// troca o window.confirm por um diálogo com o texto do Figma e "Cancelar" com o foco inicial.
import { useRef, useState } from "react";

/** O que o diálogo mostra. */
export type PedidoConfirmacao = {
  /** Pergunta, ex.: Excluir “Risoto”? */
  titulo: string;
  /** Consequência em linguagem simples. */
  texto: string;
  /** Rótulo do botão vermelho, ex.: "Excluir prato". */
  confirmar: string;
};

/**
 * Pede confirmação e devolve uma promessa: `true` se o usuário confirmou.
 * Uso: `if (!(await confirmar({ ... }))) return;` (mesmo formato do window.confirm).
 */
export function useConfirmacao() {
  const [pedido, setPedido] = useState<PedidoConfirmacao | null>(null);
  const resolver = useRef<((resposta: boolean) => void) | null>(null);

  /** Abre o diálogo com o pedido e espera a resposta. */
  function confirmar(novo: PedidoConfirmacao): Promise<boolean> {
    resolver.current?.(false);
    setPedido(novo);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }

  /** Fecha o diálogo e entrega a resposta a quem pediu. */
  function responder(resposta: boolean) {
    resolver.current?.(resposta);
    resolver.current = null;
    setPedido(null);
  }

  return { pedido, confirmar, responder };
}
