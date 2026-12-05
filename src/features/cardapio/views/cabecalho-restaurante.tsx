// Cabeçalho do cardápio: logo e nome do restaurante à esquerda, QR de avaliação à direita.
import Image from "next/image";
import Link from "next/link";

import type { CabecalhoViewModel } from "../view-models/cabecalho-view-model";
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
 * A altura vem de --altura-cabecalho (definida em TemaRestaurante), a mesma usada
 * para prender a navegação de categorias logo abaixo.
 */
export function CabecalhoRestaurante({ cabecalho }: CabecalhoRestauranteProps) {
  return (
    <header
      data-testid="cabecalho-restaurante"
      className="sticky top-0 z-20 h-[var(--altura-cabecalho,4.5rem)] bg-marca-primaria text-(--marca-sobre-primaria) shadow-sm"
    >
      <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-3 px-4">
        <Link href={cabecalho.hrefCardapio} className="flex min-h-11 min-w-0 items-center gap-3 rounded-md">
          {/* Logo sempre visível no cabeçalho fixo: carrega já, sem esperar o lazy. */}
          <Image src={cabecalho.logo} alt="" width={40} height={40} loading="eager" className="size-10 shrink-0 rounded-md" />
          {/* Até 2 linhas antes de cortar: em 390 px "Restaurante Demonstração" não cabe
              numa linha ao lado do QR. text-base cabe 2 linhas no cabeçalho de 72 px. */}
          <span className="line-clamp-2 text-base leading-tight font-semibold break-words">{cabecalho.nome}</span>
        </Link>
        {cabecalho.avaliacao && <QrAvaliacao avaliacao={cabecalho.avaliacao} />}
      </div>
    </header>
  );
}
