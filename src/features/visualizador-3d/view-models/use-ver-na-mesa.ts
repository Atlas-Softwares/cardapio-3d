"use client";

// Fluxo do botão "Ver na minha mesa": a folha "Como funciona" na primeira vez e a
// abertura da câmera (AR) sempre no toque do cliente.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject, type SyntheticEvent } from "react";

import { jaViuComoFunciona, marcarComoFuncionaVisto, type SituacaoVerNaMesa } from "../models/como-funciona-ar";

/** O que o hook precisa saber do visualizador. */
type EntradaVerNaMesa = {
  /** Situação do botão, de situacaoVerNaMesa. */
  situacao: SituacaoVerNaMesa;
  /** Se o 3D ainda está na capa (nada baixado). */
  naCapa: boolean;
  /** Se o 3D já carregou (a câmera pode abrir no toque). */
  carregado: boolean;
  /** Começa a carga do 3D. */
  carregar: () => void;
  /** Abre o AR (precisa vir de um toque). */
  abrirAr: () => void;
  /** Palco do 3D: recebe o foco quando a folha fecha e o botão não existe mais. */
  palcoRef: RefObject<HTMLElement | null>;
};

/** O que a view recebe do hook. */
export type VerNaMesa = {
  /** Ref do `<dialog>` da folha "Como funciona". */
  folhaRef: (folha: HTMLDialogElement | null) => void;
  /** Mantém a folha montada após a primeira solicitação, inclusive durante a saída. */
  folhaSolicitada: boolean;
  /** Toque em "Ver na minha mesa". */
  aoTocarVerNaMesa: () => void;
  /** Toque em "Abrir a câmera", dentro da folha. */
  aoAbrirCamera: () => void;
  /** Fecha a folha ("Agora não", Esc ou toque fora) e devolve o foco ao botão. */
  fecharFolha: () => void;
  /** Toque no fundo escurecido fecha a folha. */
  aoClicarNaFolha: (evento: MouseEvent<HTMLDialogElement>) => void;
  /** Esc nativo (evento cancel). */
  aoCancelarFolha: (evento: SyntheticEvent<HTMLDialogElement>) => void;
  /** Esc pelo teclado. */
  aoTeclarNaFolha: (evento: KeyboardEvent<HTMLDialogElement>) => void;
  /** Ref do botão "Ver na minha mesa", para devolver o foco. */
  gatilhoRef: RefObject<HTMLButtonElement | null>;
};

/** localStorage do navegador, ou null quando indisponível. */
function armazenamentoLocal(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Controla "Ver na minha mesa".
 * DECISÃO: a câmera só abre num toque. Se o 3D ainda não carregou, o primeiro toque
 * começa a carga (o botão mostra "Preparando…") e um segundo toque abre a câmera.
 * Abrir sozinho ao terminar a carga seria bloqueado pelo navegador (precisa de gesto).
 * DECISÃO: a folha só conta como vista ao tocar em "Abrir a câmera"; "Agora não" a mantém
 * para a próxima vez.
 */
export function useVerNaMesa({ situacao, naCapa, carregado, carregar, abrirAr, palcoRef }: EntradaVerNaMesa): VerNaMesa {
  const elementoFolha = useRef<HTMLDialogElement>(null);
  const aguardandoFolha = useRef(false);
  const gatilhoRef = useRef<HTMLButtonElement>(null);
  const [folhaSolicitada, setFolhaSolicitada] = useState(false);

  /** Abre o diálogo após o conteúdo chegar, preservando o anúncio pelo foco. */
  const abrirSeMontada = useCallback((folha: HTMLDialogElement | null) => {
    if (!folha || !aguardandoFolha.current) return;
    aguardandoFolha.current = false;
    if (folha.open) return;
    folha.showModal();
    folha.focus();
  }, []);

  /** Abre quando o componente sob demanda finalmente estiver montado. */
  const folhaRef = useCallback((folha: HTMLDialogElement | null) => {
    elementoFolha.current = folha;
    if (situacao !== "oculto") abrirSeMontada(folha);
  }, [abrirSeMontada, situacao]);

  /** Fecha a folha (se aberta) e devolve o foco ao botão (ou ao palco, se o botão sumiu). */
  function fecharFolha() {
    const folha = elementoFolha.current;
    if (folha?.open) folha.close();
    aguardandoFolha.current = false;
    (gatilhoRef.current ?? palcoRef.current)?.focus();
  }

  // Se o aparelho não abre AR (ou a carga falhou) com a folha aberta, ela fecha:
  // o aviso aparece na página e o 3D continua.
  // DECISÃO: nessa situação o botão "Ver na minha mesa" deixa de existir, então o foco
  // vai para o palco do 3D (que anuncia o aviso pelo aria-describedby), e não para o
  // <body> (achado A3 do teste no navegador 3).
  useEffect(() => {
    if (situacao !== "oculto") return;
    if (elementoFolha.current?.open || aguardandoFolha.current) {
      aguardandoFolha.current = false;
      elementoFolha.current?.close();
      (gatilhoRef.current ?? palcoRef.current)?.focus();
    }
  }, [situacao, palcoRef]);

  /** Abre a folha como modal, com o foco nela. */
  function abrirFolha() {
    aguardandoFolha.current = true;
    setFolhaSolicitada(true);
    abrirSeMontada(elementoFolha.current);
  }

  return {
    folhaRef,
    folhaSolicitada,
    gatilhoRef,
    aoTocarVerNaMesa: () => {
      if (situacao !== "pronto") return;
      if (naCapa) carregar();
      if (!jaViuComoFunciona(armazenamentoLocal())) {
        abrirFolha();
        return;
      }
      if (carregado) abrirAr();
    },
    aoAbrirCamera: () => {
      marcarComoFuncionaVisto(armazenamentoLocal());
      fecharFolha();
      if (carregado && situacao === "pronto") abrirAr();
    },
    fecharFolha,
    aoClicarNaFolha: (evento) => {
      if (evento.target === evento.currentTarget) fecharFolha();
    },
    aoCancelarFolha: (evento) => {
      evento.preventDefault();
      fecharFolha();
    },
    aoTeclarNaFolha: (evento) => {
      if (evento.key !== "Escape") return;
      evento.preventDefault();
      fecharFolha();
    },
  };
}
