import { useEffect, useRef, useState } from "react";
import { anuncioDeNovos } from "../models/chamados";
import { consultarChamados } from "../services/acoes-chamados";

/** Intervalo de atualização da fila enquanto a aba está visível. */
export const INTERVALO_FILA_MS = 7000;

/** Snapshot de uma requisição concluída. */
type SnapshotFila = {
  /** Resultado do servidor para o restaurante ativo. */
  dados: Awaited<ReturnType<typeof consultarChamados>>;
  /** Instante da leitura, usado no tempo de espera. */
  agora: number;
};

/**
 * Atualiza o contador e a fila sem pedidos sobrepostos e pausa em segundo plano.
 * Também monta o anúncio (aria-live) dos chamados que chegaram desde a última leitura.
 */
export function useFilaChamados(slug: string) {
  const [snapshot, setSnapshot] = useState<SnapshotFila>();
  const [falhou, setFalhou] = useState(false);
  const [versao, setVersao] = useState(0);
  const [anuncio, setAnuncio] = useState("");
  // Chamados já vistos; indefinido até a primeira leitura, que não é anunciada.
  const conhecidos = useRef<Set<string>>(undefined);
  // Restaurante a que os chamados conhecidos pertencem.
  const slugConhecido = useRef(slug);

  useEffect(() => {
    // Ao trocar de restaurante, a primeira leitura do novo também não é anunciada.
    if (slugConhecido.current !== slug) {
      slugConhecido.current = slug;
      conhecidos.current = undefined;
    }
    let ativo = true;
    let emCurso = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    /** Busca somente quando a aba está ativa. */
    async function atualizar() {
      if (!ativo || emCurso || document.hidden) return;
      emCurso = true;
      try {
        const dados = await consultarChamados(slug);
        if (ativo) {
          setAnuncio(anuncioDeNovos(conhecidos.current, dados.chamados));
          conhecidos.current = new Set(dados.chamados.map(({ id }) => id));
          setSnapshot({ dados, agora: Date.now() });
          setFalhou(false);
        }
      } catch {
        if (ativo) setFalhou(true);
      } finally {
        emCurso = false;
        if (ativo && !document.hidden) timer = setTimeout(atualizar, INTERVALO_FILA_MS);
      }
    }

    /** Cancela a espera em segundo plano e atualiza ao voltar. */
    function mudarVisibilidade() {
      clearTimeout(timer);
      if (!document.hidden) void atualizar();
    }

    void atualizar();
    document.addEventListener("visibilitychange", mudarVisibilidade);
    return () => {
      ativo = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", mudarVisibilidade);
    };
  }, [slug, versao]);

  /** Reinicia a leitura após uma operação do painel. */
  function recarregar() {
    setVersao((atual) => atual + 1);
  }

  return { snapshot, falhou, anuncio, recarregar };
}
