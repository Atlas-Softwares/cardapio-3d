"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { registrarVoltaAoCardapio } from "./foco-navegacao";
import { comFiltroDoCardapio, useFiltroDaUrl } from "./navegacao-cardapio";

/** Leva de volta ao card com os filtros que vieram da lista; lá, o foco volta ao card. */
export function LinkVoltarCardapio({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, "href"> & {
  /** Destino do card na lista. */
  href: string;
}) {
  const { busca, so3d, dietas } = useFiltroDaUrl();
  return <Link {...props} href={comFiltroDoCardapio(href, busca, so3d, dietas)} onClick={(evento) => {
    registrarVoltaAoCardapio();
    onClick?.(evento);
  }} />;
}
