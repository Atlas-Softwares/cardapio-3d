"use client";

import { useEffect, useState } from "react";
import type { ContadoresEstatisticas, EstatisticasPrato, PeriodoEstatisticas } from "../models/estatisticas";
import { consultarEstatisticas } from "../services/acoes-estatisticas";

/** Ordenações oferecidas depois de carregar os contadores. */
export const ORDENACOES = {
  visualizacoes: "Mais visualizações",
  aberturas3d: "Mais aberturas do 3D",
  toquesAr: "Mais toques em Ver na minha mesa",
  taxa: "Maior taxa de abertura 3D",
  nome: "Nome do prato",
} as const;

/** Chave da ordenação escolhida no painel. */
export type OrdemEstatisticas = keyof typeof ORDENACOES;

/** Resposta associada ao restaurante, período e tentativa que a originaram. */
type Resultado = {
  /** Chave da solicitação concluída. */
  chave: string;
  /** Linhas, quando a leitura pôde ser concluída. */
  pratos?: EstatisticasPrato[];
};

/** Divide pelos registros de vista quando há um denominador. */
export function taxaDeAbertura(dados: ContadoresEstatisticas) {
  return dados.visualizacoes > 0 ? dados.aberturas3d / dados.visualizacoes : null;
}

/** Soma contadores brutos para a taxa geral usar o mesmo denominador. */
function somarPratos(pratos: readonly EstatisticasPrato[]): ContadoresEstatisticas {
  return pratos.reduce((total, prato) => ({
    visualizacoes: total.visualizacoes + prato.visualizacoes,
    aberturas3d: total.aberturas3d + prato.aberturas3d,
    toquesAr: total.toquesAr + prato.toquesAr,
    arIndisponivel: total.arIndisponivel + prato.arIndisponivel,
    arFalhou: total.arFalhou + prato.arFalhou,
  }), { visualizacoes: 0, aberturas3d: 0, toquesAr: 0, arIndisponivel: 0, arFalhou: 0 });
}

/** Ordena os pratos sem alterar o resultado original, usando nome para desempate. */
function ordenarPratos(pratos: readonly EstatisticasPrato[], ordem: OrdemEstatisticas) {
  return [...pratos].sort((a, b) => {
    const porNome = a.nome.localeCompare(b.nome, "pt-BR") || a.produtoId.localeCompare(b.produtoId);
    if (ordem === "nome") return porNome;
    if (ordem === "taxa") return ((taxaDeAbertura(b) ?? -1) - (taxaDeAbertura(a) ?? -1)) || porNome;
    return (b[ordem] - a[ordem]) || porNome;
  });
}

/** Carrega somente o período ativo e mantém a ordenação na própria tela. */
export function useEstatisticas(restaurante: string) {
  const [periodo, setPeriodo] = useState<PeriodoEstatisticas>(7);
  const [ordem, setOrdem] = useState<OrdemEstatisticas>("visualizacoes");
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<Resultado>();
  const chave = `${restaurante}/${periodo}/${tentativa}`;

  useEffect(() => {
    let vigente = true;
    void consultarEstatisticas(restaurante, periodo).then((pratos) => {
      if (vigente) setResultado({ chave, pratos });
    }).catch(() => {
      if (vigente) setResultado({ chave });
    });
    return () => { vigente = false; };
  }, [chave, restaurante, periodo]);

  const dados = resultado?.chave === chave ? resultado : undefined;
  const pratos = dados?.pratos;
  const totais = pratos && somarPratos(pratos);
  return {
    periodo,
    setPeriodo,
    ordem,
    setOrdem,
    carregando: !dados,
    erro: !!dados && !pratos,
    pratos: pratos && ordenarPratos(pratos, ordem),
    totais,
    /** Há pratos, mas nenhum evento no período. */
    semDados: !!pratos?.length && !!totais && Object.values(totais).every((valor) => valor === 0),
    tentarNovamente: () => setTentativa((atual) => atual + 1),
  };
}
