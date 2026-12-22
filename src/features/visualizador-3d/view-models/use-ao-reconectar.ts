import { useEffect, useRef } from "react";

/**
 * Chama `acao` uma vez quando a internet volta (evento "online" da janela),
 * enquanto `ativo` for verdadeiro. Usado para refazer a carga do 3D sozinho
 * depois de uma falha por falta de conexão.
 */
export function useAoReconectar(ativo: boolean, acao: () => void) {
  // A ação mais recente, sem refazer a escuta a cada render.
  const acaoRef = useRef(acao);
  useEffect(() => {
    acaoRef.current = acao;
  });

  useEffect(() => {
    if (!ativo) return;
    /** Repete a ação quando o navegador avisa que voltou a ter conexão. */
    function aoVoltar() {
      acaoRef.current();
    }
    window.addEventListener("online", aoVoltar, { once: true });
    return () => window.removeEventListener("online", aoVoltar);
  }, [ativo]);
}
