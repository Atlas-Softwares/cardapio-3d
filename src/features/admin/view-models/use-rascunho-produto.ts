import { useCallback, useEffect, useState } from "react";

/** Protege o cadastro em edição quando a ação realmente sai do formulário. */
export function useRascunhoProduto() {
  const [alterado, setAlterado] = useState(false);

  /** Marca os campos ou arquivos como alterados até salvar ou descartar. */
  const marcarAlterado = useCallback(() => setAlterado(true), []);

  /** Limpa o aviso após salvar ou sair explicitamente do formulário. */
  const limparRascunho = useCallback(() => setAlterado(false), []);

  useEffect(() => {
    if (!alterado) return;
    /** Pede confirmação nativa para recarregar ou fechar a aba com alterações. */
    function avisar(evento: BeforeUnloadEvent) {
      evento.preventDefault();
      evento.returnValue = "";
    }
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [alterado]);

  /** DECISÃO: confirma somente ao sair do cadastro, trocar de restaurante ou sair do painel. */
  function podeSair() {
    return !alterado || window.confirm("Há alterações não salvas no produto. Deseja sair mesmo assim?");
  }

  /** Cancela a navegação ou o envio do formulário quando o usuário prefere ficar. */
  function protegerSaida(evento: { preventDefault: () => void }) {
    if (!podeSair()) evento.preventDefault();
  }

  return { marcarAlterado, limparRascunho, podeSair, protegerSaida };
}

/** Operações de proteção do cadastro compartilhadas com a moldura do painel. */
export type RascunhoProduto = ReturnType<typeof useRascunhoProduto>;
