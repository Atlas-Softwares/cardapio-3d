"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { consumirFoco } from "../view-models/foco-navegacao";

/**
 * Título da página do produto. Quando o cliente chega tocando num card, o foco vai para
 * ele (leitor de tela anuncia o prato e a leitura segue a partir daqui). Aberto direto
 * pelo QR ou pelo endereço, o foco fica onde o navegador deixou.
 */
export function TituloProduto({ children }: { /** Nome do produto. */ children: ReactNode }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (consumirFoco("produto")) titulo.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={titulo} tabIndex={-1}
      className="rounded-controle text-2xl leading-tight font-bold tracking-tight focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco">
      {children}
    </h1>
  );
}
