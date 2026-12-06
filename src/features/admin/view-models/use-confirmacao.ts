"use client";

// Confirmação antes de excluir (docs/DESIGN.md, seção 7, item 4; auditoria A2):
// troca o window.confirm por um diálogo com o texto do Figma e "Cancelar" com o foco inicial.
import { useRef, useState } from "react";
import dynamic from "next/dynamic";

/** O diálogo entra no bundle do painel quando a primeira confirmação é pedida. */
export const DialogoConfirmacao = dynamic(() =>
  import("../views/dialogo-confirmacao").then((modulo) => modulo.DialogoConfirmacao), { ssr: false });

/** O que o diálogo mostra. */
export type PedidoConfirmacao = {
  /** Pergunta, ex.: Excluir “Risoto”? */
  titulo: string;
  /** Consequência em linguagem simples. */
  texto: string;
  /** Rótulo do botão de confirmar, ex.: "Excluir prato". */
  confirmar: string;
  /**
   * "perigo" (padrão): botão vermelho com lixeira, para excluir.
   * "neutro": botão principal do painel, para ações que se desfazem (esgotado, destaque).
   */
  tom?: "perigo" | "neutro";
  /** Mostra a lixeira no botão de perigo (padrão true); false para perigo que não é excluir. */
  icone?: boolean;
};

/**
 * Pede confirmação e devolve uma promessa: `true` se o usuário confirmou.
 * Uso: `if (!(await confirmar({ ... }))) return;` (mesmo formato do window.confirm).
 */
export function useConfirmacao() {
  const [pedido, setPedido] = useState<PedidoConfirmacao | null>(null);
  const [solicitado, setSolicitado] = useState(false);
  const resolver = useRef<((resposta: boolean) => void) | null>(null);

  /** Abre o diálogo com o pedido e espera a resposta. */
  function confirmar(novo: PedidoConfirmacao): Promise<boolean> {
    resolver.current?.(false);
    setSolicitado(true);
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

  return { pedido, solicitado, confirmar, responder };
}
