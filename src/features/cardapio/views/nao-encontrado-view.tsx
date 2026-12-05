// Tela de "não encontrado" no tema neutro (sem as cores de nenhum restaurante).
import { UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import { TEMA_PADRAO, variaveisDoTema } from "../models/restaurante";

/** Variáveis do tema neutro: sobrescrevem as do restaurante quando a tela fica dentro do layout dele. */
const ESTILO_NEUTRO = variaveisDoTema(TEMA_PADRAO) as CSSProperties;

/** Props da tela de não encontrado. */
type NaoEncontradoViewProps = {
  /** Título principal. */
  titulo: string;
  /** Explicação curta. */
  mensagem: string;
  /** Destino do botão. */
  href: string;
  /** Texto do botão. */
  rotuloLink: string;
};

/** Mensagem de página inexistente com um caminho de volta. */
export function NaoEncontradoView({ titulo, mensagem, href, rotuloLink }: NaoEncontradoViewProps) {
  return (
    <main
      style={ESTILO_NEUTRO}
      className="bg-marca-fundo px-4 py-12 text-center text-marca-texto sm:py-16"
    >
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-marca-superficie-2">
          <UtensilsCrossed className="size-7 text-marca-texto-suave" />
        </span>
        <h1 className="text-2xl leading-tight font-bold tracking-tight">{titulo}</h1>
        <p className="text-base leading-6 text-marca-texto-suave">{mensagem}</p>
        <Link
          href={href}
          className="inline-flex min-h-toque-principal items-center justify-center rounded-full bg-marca-primaria px-5 py-2 text-base leading-5 font-semibold text-marca-sobre-primaria focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
        >
          {rotuloLink}
        </Link>
      </div>
    </main>
  );
}
