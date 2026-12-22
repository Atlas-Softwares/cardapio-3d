/** Janelas de consulta disponíveis no painel. */
export type PeriodoEstatisticas = 7 | 30;

/** Contadores somados por prato na janela escolhida. */
export type ContadoresEstatisticas = {
  /** Visitas à página do prato. */
  visualizacoes: number;
  /** Toques no botão Girar em 3D. */
  aberturas3d: number;
  /** Toques no botão Ver na minha mesa. */
  toquesAr: number;
  /** Visualizadores que reportaram a indisponibilidade de AR. */
  arIndisponivel: number;
  /** Visualizadores que reportaram falha ao abrir AR. */
  arFalhou: number;
};

/** Linha de estatísticas de um prato. */
export type EstatisticasPrato = ContadoresEstatisticas & {
  /** Identificador interno que mantém a linha estável caso o nome mude. */
  produtoId: string;
  /** Nome atual no cadastro. */
  nome: string;
};
