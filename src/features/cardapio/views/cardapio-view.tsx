"use client";

// Página do cardápio: título acessível e a lista interativa (busca, filtro,
// navegação por categorias e cards).
import { SeloHorario } from "@/features/horario/views/selo-horario";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import type { HorarioSemana } from "@/features/horario/models/horario";
import type { SecaoCardapioViewModel } from "../view-models/cardapio-view-model";
import { CardapioInterativo } from "./cardapio-interativo";
import { TransicaoCardapio } from "./transicoes-cardapio";

/** Props da página do cardápio. */
type CardapioViewProps = {
  /** Nome do restaurante (título da página, para leitores de tela). */
  nomeRestaurante: string;
  /** Seções já montadas, na ordem do cardápio. */
  secoes: SecaoCardapioViewModel[];
  /** Horário de funcionamento (selo "Aberto agora/Fechado"); ausente = sem selo. */
  horarios?: HorarioSemana | null;
};

/**
 * Cardápio pensado para o celular; sem produtos, mostra um aviso no lugar da lista.
 * Componente de cliente para os textos seguirem o idioma escolhido (as props são só dados).
 */
export function CardapioView({ nomeRestaurante, secoes, horarios }: CardapioViewProps) {
  const { t } = useIdioma();
  const conteudo = (
    <main className="mx-auto max-w-3xl pb-10">
      <h1 className="sr-only">{t.cardapio.titulo(nomeRestaurante)}</h1>
      <SeloHorario horarios={horarios} />
      {secoes.length === 0 ? (
        <p className="px-4 py-10 text-center text-base leading-6 text-marca-texto-suave">{t.cardapio.emPreparacao}</p>
      ) : (
        <CardapioInterativo secoes={secoes} />
      )}
    </main>
  );
  return <TransicaoCardapio>{conteudo}</TransicaoCardapio>;
}
