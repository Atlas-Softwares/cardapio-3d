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
      className="mx-auto flex max-w-xl flex-col items-center gap-4 bg-marca-fundo px-6 py-16 text-center text-marca-texto"
    >
      <UtensilsCrossed aria-hidden="true" className="size-10 text-marca-texto/50" />
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <p className="text-marca-texto/75">{mensagem}</p>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center rounded-full bg-marca-primaria px-5 font-medium text-(--marca-sobre-primaria)"
      >
        {rotuloLink}
      </Link>
    </main>
  );
}
