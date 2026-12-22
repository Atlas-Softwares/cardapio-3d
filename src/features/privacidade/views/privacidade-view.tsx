// Página de privacidade: texto corrido, uma coluna estreita e um caminho de volta ao cardápio.
import Link from "next/link";

import { ATUALIZADA_EM, type PoliticaPrivacidade } from "../models/politica";

/** Props da página de privacidade. */
type PrivacidadeViewProps = {
  /** Política já montada com o nome do restaurante. */
  politica: PoliticaPrivacidade;
  /** Destino do link de volta (cardápio do restaurante ou página inicial). */
  voltarHref: string;
};

/** Política de privacidade em seções curtas, com o link de volta no topo. */
export function PrivacidadeView({ politica, voltarHref }: PrivacidadeViewProps) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 break-words sm:py-12">
      <Link
        href={voltarHref}
        className="inline-flex min-h-toque-principal items-center text-base font-semibold text-marca-texto underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
      >
        Voltar ao cardápio
      </Link>
      <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight text-balance">Privacidade</h1>
      <p className="mt-3 text-lg leading-7 text-marca-texto-suave">
        O que acontece com os seus dados quando você usa este cardápio.
      </p>
      {politica.secoes.map((secao) => (
        <section key={secao.id} id={secao.id} aria-labelledby={`${secao.id}-titulo`} className="mt-8">
          <h2 id={`${secao.id}-titulo`} className="text-xl leading-snug font-semibold text-balance">{secao.titulo}</h2>
          {secao.paragrafos.map((paragrafo) => (
            <p key={paragrafo} className="mt-3 text-base leading-7 text-pretty">{paragrafo}</p>
          ))}
        </section>
      ))}
      <p className="mt-10 text-sm leading-5 text-marca-texto-suave">Atualizada em {ATUALIZADA_EM}.</p>
    </main>
  );
}
