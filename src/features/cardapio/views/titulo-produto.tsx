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
    if (!consumirFoco("produto")) return;
    // Achado A2 (teste 5): vindo do fim de uma lista longa, o roteador às vezes não rola
    // (o topo da página nova já está visível) e o link "Cardápio" fica sob o cabeçalho fixo.
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={titulo} tabIndex={-1}
      className="rounded-controle font-letreiro text-4xl leading-[1.05] text-balance focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco">
      {children}
    </h1>
  );
}
