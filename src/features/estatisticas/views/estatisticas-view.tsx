"use client";

import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { classesPainel as css } from "@/features/admin/views/classes-painel";
import { estatisticasParaCsv, nomeArquivoCsv } from "../models/csv-estatisticas";
import type { ContadoresEstatisticas, EstatisticasPrato, PeriodoEstatisticas } from "../models/estatisticas";
import { ORDENACOES, taxaDeAbertura, useEstatisticas, type OrdemEstatisticas } from "../view-models/use-estatisticas";

const numero = new Intl.NumberFormat("pt-BR");
const porcentagem = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

/** Apresenta números comparáveis tanto no resumo quanto na lista de pratos. */
function Metricas({ dados, resumo = false }: {
  /** Contadores brutos do recorte exibido. */
  dados: ContadoresEstatisticas;
  /** Destaca o resumo na parte superior do painel. */
  resumo?: boolean;
}) {
  const taxa = taxaDeAbertura(dados);
  const metricas = [
    ["Visualizações", numero.format(dados.visualizacoes)],
    ["Aberturas do 3D", numero.format(dados.aberturas3d)],
    ["Toques em Ver na minha mesa", numero.format(dados.toquesAr)],
    ["Taxa de abertura 3D", taxa === null ? "—" : porcentagem.format(taxa)],
  ];
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {metricas.map(([rotulo, valor]) => <div key={rotulo} className={resumo
      ? "flex min-w-0 flex-col gap-1 rounded-controle bg-marca-superficie-2 p-3"
      : "min-w-0"}>
      <dt className={css.mensagem}>{rotulo}</dt>
      <dd className={resumo ? "text-xl font-bold tabular-nums sm:text-2xl" : "font-semibold tabular-nums"}>{valor}</dd>
    </div>)}
  </dl>;
}

/** Baixa a planilha dos pratos já carregados (na ordem da tela), sem nova consulta ao servidor; devolve o nome do arquivo. */
function baixarCsv(restaurante: string, periodo: PeriodoEstatisticas, pratos: readonly EstatisticasPrato[]) {
  const url = URL.createObjectURL(new Blob([estatisticasParaCsv(pratos)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivoCsv(restaurante, periodo);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return link.download;
}

/** Mostra a adoção de 3D e as ações de AR do cardápio do restaurante ativo. */
export function EstatisticasView({ restaurante }: {
  /** Slug do restaurante ativo no painel. */
  restaurante: string;
}) {
  const vm = useEstatisticas(restaurante);
  const titulo = useRef<HTMLHeadingElement>(null);
  // O download não dá retorno na tela: o aviso confirma (e é lido pelo leitor de tela).
  const [baixado, setBaixado] = useState<string | null>(null);

  useEffect(() => { titulo.current?.focus(); }, []);

  return <section aria-labelledby="titulo-estatisticas" className="grid gap-5">
    <div>
      <h2 id="titulo-estatisticas" ref={titulo} tabIndex={-1} className={css.titulo}>Estatísticas</h2>
      <p className={`mt-1 ${css.mensagem}`}>Uso do cardápio e do 3D, por dia no horário de Brasília.</p>
    </div>
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm font-semibold">Período</legend>
      <div className={css.acoes}>
        {([7, 30] as const).map((dias) => <button
          key={dias} type="button" aria-pressed={vm.periodo === dias}
          className={vm.periodo === dias ? css.botao : css.secundario}
          onClick={() => vm.setPeriodo(dias)}
        >Últimos {dias} dias</button>)}
      </div>
    </fieldset>
    <div aria-busy={vm.carregando} className="grid gap-5">
      {vm.carregando && <p role="status" className={css.mensagem}>Carregando estatísticas…</p>}
      {vm.erro && <div className={`${css.secao} grid gap-3`}>
        <p role="alert" className={css.erro}>Não foi possível carregar as estatísticas.</p>
        <button type="button" className={css.secundario} onClick={vm.tentarNovamente}>Tentar novamente</button>
      </div>}
      {vm.pratos?.length === 0 && <p role="status" className={css.secao}>Cadastre pratos para ver as estatísticas.</p>}
      {vm.semDados && <p role="status" className={css.secao}>Ainda não há dados nesse período.</p>}
      {vm.totais && !!vm.pratos?.length && !vm.semDados && <>
        <section className={css.secao} aria-labelledby="totais-estatisticas">
          <h3 id="totais-estatisticas" className={css.subtitulo}>Totais dos últimos {vm.periodo} dias</h3>
          <Metricas dados={vm.totais} resumo />
          <p className={`mt-3 ${css.mensagem}`}>AR indisponível em {numero.format(vm.totais.arIndisponivel)} registros.
            Falhas ao abrir AR em {numero.format(vm.totais.arFalhou)} registros.</p>
          <p className={css.mensagem}>A taxa divide as aberturas do 3D pelas visualizações.</p>
        </section>
        <section className={css.secao} aria-labelledby="pratos-estatisticas">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="pratos-estatisticas" className={`${css.subtitulo} mb-0`}>Por prato</h3>
            <button type="button" className={css.secundario}
              onClick={() => setBaixado(baixarCsv(restaurante, vm.periodo, vm.pratos ?? []))}>
              <Download aria-hidden="true" className="size-5" />
              Baixar planilha (CSV)
            </button>
            <label className={css.rotulo}>Ordenar por
              <select className={css.campo} value={vm.ordem}
                onChange={(evento) => vm.setOrdem(evento.target.value as OrdemEstatisticas)}>
                {Object.entries(ORDENACOES).map(([chave, rotulo]) => <option key={chave} value={chave}>{rotulo}</option>)}
              </select>
            </label>
          </div>
          {/* Região sempre presente: o leitor de tela só anuncia mudanças em região que já existia. */}
          <p role="status" className={`${baixado ? "mt-3" : ""} ${css.mensagem}`}>
            {baixado && `Planilha baixada: ${baixado}. Procure na pasta de downloads.`}
          </p>
          <ul className={css.lista}>
            {vm.pratos.map((prato) => <li className={css.linha} key={prato.produtoId}>
              <h4 className="font-semibold break-words">{prato.nome}</h4>
              <Metricas dados={prato} />
            </li>)}
          </ul>
        </section>
      </>}
    </div>
  </section>;
}
