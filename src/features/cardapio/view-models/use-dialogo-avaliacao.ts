"use client";

// Estado do diálogo do QR de avaliação no Google: abre ao tocar no botão do cabeçalho,
// fecha pelo botão "Fechar", pela tecla Esc ou com um toque fora do quadro.
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject, type SyntheticEvent } from "react";

/** O que a view do QR de avaliação recebe do hook. */
export type DialogoAvaliacao = {
  /** Se o diálogo está aberto (vira aria-expanded no botão do cabeçalho). */
  aberto: boolean;
  /** Renderiza o conteúdo ampliado a partir da primeira abertura. */
  conteudoSolicitado: boolean;
  /** Ref do `<dialog>` nativo. */
  dialogoRef: RefObject<HTMLDialogElement | null>;
  /** Ref do botão do cabeçalho, para devolver o foco a ele ao fechar. */
  gatilhoRef: RefObject<HTMLButtonElement | null>;
  /** Abre o diálogo como modal e leva o foco para ele. */
  abrir: () => void;
  /** Fecha o diálogo e devolve o foco ao botão do cabeçalho. */
  fechar: () => void;
  /** Clique no próprio `<dialog>` (o fundo escurecido, fora do quadro) fecha. */
  aoClicarNoDialogo: (evento: MouseEvent<HTMLDialogElement>) => void;
  /** Esc: o navegador dispara "cancel"; fechamos pelo mesmo caminho para devolver o foco. */
  aoCancelar: (evento: SyntheticEvent<HTMLDialogElement>) => void;
  /** Esc também pelo teclado, para quem não dispara "cancel" (navegadores antigos e testes). */
  aoTeclar: (evento: KeyboardEvent<HTMLDialogElement>) => void;
};

/**
 * Controla o `<dialog>` do QR de avaliação.
 * DECISÃO: `<dialog>` nativo com showModal(): o navegador já prende o foco dentro dele,
 * escurece o fundo e deixa o resto da página inerte, sem biblioteca extra.
 */
export function useDialogoAvaliacao(): DialogoAvaliacao {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const gatilhoRef = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState(false);
  const [conteudoSolicitado, setConteudoSolicitado] = useState(false);

  // Abre depois que o título e o conteúdo estiverem no DOM, para o foco já anunciar o diálogo.
  useLayoutEffect(() => {
    const dialogo = dialogoRef.current;
    if (!aberto || !dialogo || dialogo.open) return;
    dialogo.showModal();
    dialogo.focus();
  }, [aberto]);

  /** Abre como modal; o foco vai para o próprio diálogo, que anuncia título e descrição. */
  function abrir() {
    setConteudoSolicitado(true);
    setAberto(true);
  }

  /** Fecha (se ainda aberto) e devolve o foco ao botão que abriu. */
  function fechar() {
    const dialogo = dialogoRef.current;
    if (dialogo?.open) dialogo.close();
    setAberto(false);
    gatilhoRef.current?.focus();
  }

  return {
    aberto,
    conteudoSolicitado,
    dialogoRef,
    gatilhoRef,
    abrir,
    fechar,
    aoClicarNoDialogo: (evento) => {
      // O conteúdo fica num quadro interno; o alvo só é o <dialog> quando o toque cai no fundo.
      if (evento.target === evento.currentTarget) fechar();
    },
    aoCancelar: (evento) => {
      evento.preventDefault();
      fechar();
    },
    aoTeclar: (evento) => {
      if (evento.key !== "Escape") return;
      evento.preventDefault();
      fechar();
    },
  };
}
