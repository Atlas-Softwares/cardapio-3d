"use client";

// Diálogo de confirmação de exclusão (Figma 11:437): título, consequência, "Cancelar"
// (foco inicial, a escolha segura) e o botão vermelho de excluir (ou o principal, no tom "neutro").
import { Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import type { PedidoConfirmacao } from "../view-models/use-confirmacao";
import { classesPainel } from "./classes-painel";

/** Props do diálogo. */
type DialogoConfirmacaoProps = {
  /** Pedido em andamento; `null` mantém o diálogo fechado. */
  pedido: PedidoConfirmacao | null;
  /** Resposta do usuário (Esc e toque fora contam como "Cancelar"). */
  responder: (resposta: boolean) => void;
};

/**
 * `<dialog>` nativo com showModal(): prende o foco e deixa o resto da página inerte.
 * O navegador devolve o foco ao botão que abriu quando o diálogo fecha.
 */
export function DialogoConfirmacao({ pedido, responder }: DialogoConfirmacaoProps) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const origem = useRef<Element | null>(null);
  const titulo = useId();
  const texto = useId();
  // O conteúdo acompanha o fade de saída, dentro do diálogo já fechado e inerte.
  const [ultimoPedido, guardarPedido] = useState(pedido);
  if (pedido && pedido !== ultimoPedido) guardarPedido(pedido);

  // Abre e fecha o <dialog> conforme o pedido; o foco vai para "Cancelar" e volta depois.
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (pedido && !elemento.open) {
      origem.current = document.activeElement;
      elemento.showModal();
      cancelar.current?.focus();
    } else if (!pedido && elemento.open) {
      elemento.close();
      const anterior = origem.current as HTMLElement | null;
      // No Safari/Mac o clique não dá foco ao botão: sem um elemento focável para voltar,
      // o foco vai para o título da lista (achado do teste 3).
      if (anterior && anterior !== document.body && anterior.isConnected) anterior.focus();
      else {
        const titulo = elemento.closest("section")?.querySelector<HTMLElement>("h2");
        if (titulo) {
          titulo.tabIndex = -1;
          titulo.focus();
        }
      }
    }
  }, [pedido]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={titulo}
      aria-describedby={texto}
      onCancel={(evento) => {
        evento.preventDefault();
        responder(false);
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) responder(false);
      }}
      className="movimento-dialogo m-auto w-[calc(100%-2rem)] max-w-md rounded-folha bg-marca-superficie p-0 text-marca-texto shadow-flutuante backdrop:bg-black/50"
    >
      {ultimoPedido && (
        <div className="flex flex-col gap-4 p-6 sm:p-8">
          <h2 id={titulo} className="text-lg leading-6 font-semibold wrap-anywhere">
            {ultimoPedido.titulo}
          </h2>
          <p id={texto} className="text-marca-texto-suave">
            {ultimoPedido.texto}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button ref={cancelar} type="button" className={classesPainel.secundario} onClick={() => responder(false)}>
              Cancelar
            </button>
            <button type="button" className={ultimoPedido.tom === "neutro" ? classesPainel.botao : classesPainel.perigo}
              onClick={() => responder(true)}>
              {ultimoPedido.tom !== "neutro" && ultimoPedido.icone !== false && <Trash2 aria-hidden="true" className="size-5" />}
              {ultimoPedido.confirmar}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
