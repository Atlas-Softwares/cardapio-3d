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

/** Cabeçalho com as cores da marca; o QR some quando o restaurante não tem link. */
export function CabecalhoRestaurante({ cabecalho }: CabecalhoRestauranteProps) {
  return (
    <header className="bg-marca-primaria text-(--marca-sobre-primaria)">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
        <Link href={cabecalho.hrefCardapio} className="flex min-h-11 min-w-0 items-center gap-3 rounded-md">
          <Image src={cabecalho.logo} alt="" width={44} height={44} className="size-11 shrink-0 rounded-md" />
          <span className="truncate text-lg font-semibold">{cabecalho.nome}</span>
        </Link>
        {cabecalho.avaliacao && <QrAvaliacao avaliacao={cabecalho.avaliacao} />}
      </div>
    </header>
  );
}
