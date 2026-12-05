import { useEffect, useRef, type PointerEvent } from "react";
import { preload } from "react-dom";

/** Antecipa o arquivo público após intenção no botão, com tempo para cancelar um gesto de rolagem. */
export function useAnteciparGlb(url: string | undefined) {
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  /** Cancela a antecipação antes de ela gerar tráfego. */
  function cancelar() {
    clearTimeout(espera.current);
  }

  useEffect(() => cancelar, [url]);

  /** DECISÃO: só o controle dedicado indica intenção. O card e a página em repouso não baixam GLB. */
  function antecipar(evento: PointerEvent<HTMLButtonElement>) {
    cancelar();
    if (!url || !/^\/(?:arquivos|modelos)\//.test(url)) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    espera.current = setTimeout(() => {
      preload(url, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "low" });
    }, evento.pointerType === "touch" ? 180 : 120);
  }

  return {
    onPointerEnter: antecipar,
    onPointerLeave: cancelar,
    onPointerCancel: cancelar,
    onPointerDown: (evento: PointerEvent<HTMLButtonElement>) => {
      if (evento.pointerType === "touch") antecipar(evento);
    },
    onPointerMove: (evento: PointerEvent<HTMLButtonElement>) => {
      if (evento.pointerType === "touch") cancelar();
    },
    onPointerUp: cancelar,
  };
}
