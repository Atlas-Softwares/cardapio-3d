"use client";

// Qual categoria o cliente está vendo, para marcar o chip ativo (aria-current)
// na barra de categorias presa no topo.
import { useEffect, useState } from "react";

/**
 * Distância do topo da janela até onde o conteúdo começa a aparecer: cabeçalho
 * (64 px) + barra de categorias (60 px) + uma folga. Uma seção vira a ativa quando
 * o título dela passa dessa linha.
 * DECISÃO: valor fixo em vez de medir o DOM; muda junto com --altura-cabecalho.
 */
export const DESLOCAMENTO_CATEGORIA_ATIVA = 140;

/**
 * Escolhe a âncora ativa: a última seção cujo topo já passou da linha de leitura.
 * Antes da primeira seção chegar lá, a primeira é a ativa (como no Figma).
 * No fim da página, a última é a ativa: uma última seção curta nunca chega à
 * linha de leitura (achado A2 do teste no navegador 3).
 * Função pura para testar sem rolagem de verdade.
 */
export function escolherAtiva(
  topos: readonly { ancora: string; topo: number }[],
  deslocamento: number,
  noFim = false,
): string | null {
  if (topos.length === 0) return null;
  if (noFim) return topos[topos.length - 1].ancora;
  let ativa = topos[0].ancora;
  for (const { ancora, topo } of topos) {
    if (topo - deslocamento <= 1) ativa = ancora;
  }
  return ativa;
}

/**
 * Diz se a janela rolou até o fim da página. Página sem rolagem (ou ainda no topo)
 * não conta, para a primeira categoria seguir ativa ao abrir.
 */
export function chegouAoFim(): boolean {
  const { scrollY, innerHeight } = window;
  return scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
}

/**
 * Acompanha a rolagem e devolve a âncora da seção visível. Mede no próximo quadro
 * de animação (no máximo uma medição por quadro) e escuta só rolagem e redimensionamento.
 */
export function useCategoriaAtiva(ancoras: readonly string[]): string | null {
  // Chave estável da lista para refazer a escuta quando a busca muda as seções.
  const chave = ancoras.join("|");
  const [medida, setMedida] = useState<string | null>(null);

  useEffect(() => {
    const lista = chave === "" ? [] : chave.split("|");
    let quadro = 0;

    /** Mede a posição de cada seção e atualiza a ativa. */
    const medir = () => {
      quadro = 0;
      const topos = lista.flatMap((ancora) => {
        const secao = document.getElementById(ancora);
        return secao ? [{ ancora, topo: secao.getBoundingClientRect().top }] : [];
      });
      setMedida(escolherAtiva(topos, DESLOCAMENTO_CATEGORIA_ATIVA, chegouAoFim()));
    };
    /** Agenda uma medição para o próximo quadro, sem acumular. */
    const agendar = () => {
      if (quadro === 0) quadro = requestAnimationFrame(medir);
    };

    agendar();
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      if (quadro !== 0) cancelAnimationFrame(quadro);
    };
  }, [chave]);

  // Se a busca tirou a seção medida da lista, cai para a primeira até a próxima medição.
  return medida !== null && ancoras.includes(medida) ? medida : (ancoras[0] ?? null);
}
