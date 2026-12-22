// Cabeçalho do cardápio: logo e nome do restaurante à esquerda; seletor de idioma e QR de avaliação à direita.
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { MesaNoCardapio } from "@/features/mesa-garcom/views/mesa-no-cardapio";

import type { CabecalhoViewModel } from "../view-models/cabecalho-view-model";
import { IDIOMAS_LIGADOS } from "@/features/idiomas/models/idiomas";
import { SeletorIdioma } from "@/features/idiomas/views/seletor-idioma";
import { QrAvaliacao } from "./qr-avaliacao";

/** Props do cabeçalho. */
type CabecalhoRestauranteProps = {
  /** Dados prontos do cabeçalho. */
  cabecalho: CabecalhoViewModel;
};

/**
 * Cabeçalho com as cores da marca; o QR some quando o restaurante não tem link.
 * DECISÃO (ESCOPO item 7): o cabeçalho fica sempre visível (sticky), compacto, em
 * todas as telas do restaurante. Assim o QR de avaliação continua no canto superior
 * direito ao rolar e ao voltar do AR (Scene Viewer/Quick Look devolvem a página
 * onde ela estava, geralmente rolada até o visualizador), sem botão flutuante extra.
 * A altura vem de --altura-cabecalho (64 px, definida em TemaRestaurante), a mesma
 * usada para prender a barra de categorias logo abaixo.
 * Figma: componente "Cabeçalho do restaurante" (logo de 40 px, nome em até 2 linhas).
 */
export function CabecalhoRestaurante({ cabecalho }: CabecalhoRestauranteProps) {
  return (
    <header
      data-testid="cabecalho-restaurante"
      className="sticky top-0 z-20 h-[var(--altura-cabecalho,4rem)] bg-marca-primaria text-marca-sobre-primaria [view-transition-name:cabecalho-cardapio]"
    >
      <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-3 px-4 py-2">
        <Link
          href={cabecalho.hrefCardapio}
          className="flex min-h-toque min-w-0 items-center gap-3 rounded-controle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          {/* Logo sempre visível no cabeçalho fixo: carrega já, sem esperar o lazy. */}
          <Image src={cabecalho.logo} alt="" width={40} height={40} loading="eager" className="size-10 shrink-0 rounded-full" />
          {/* Até 2 linhas antes de cortar (18/22 condensada: 2 linhas = 44 px cabem nos 64 px). */}
          <span className="line-clamp-2 font-letreiro text-lg leading-[22px] break-words">{cabecalho.nome}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* MVP só em português: o seletor volta quando IDIOMAS_LIGADOS for true. */}
          {IDIOMAS_LIGADOS && <SeletorIdioma />}
          <Suspense fallback={null}><MesaNoCardapio slug={cabecalho.hrefCardapio.slice(1)} /></Suspense>
          {cabecalho.avaliacao && <QrAvaliacao avaliacao={cabecalho.avaliacao} />}
        </div>
      </div>
    </header>
  );
}
