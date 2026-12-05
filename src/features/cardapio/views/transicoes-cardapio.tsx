"use client";

import { usePathname } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";

/** Classe aplicada conforme o tipo que o Link do Next repassa a addTransitionType. */
const direcao = { "abrir-produto": "abrir-produto", "voltar-cardapio": "voltar-cardapio" };

/** Limite de transição da rota, instalado abaixo do cabeçalho persistente. */
export function TransicaoCardapio({ children }: { /** Conteúdo da rota. */ children: ReactNode }) {
  return (
    <ViewTransition
      default="none"
      enter={{ ...direcao, default: "revelar-conteudo" }}
      exit={{ ...direcao, default: "none" }}
    >
      {children}
    </ViewTransition>
  );
}

/** Nome CSS estável por caminho canônico, com os dois slugs e sem busca ou âncora. */
function nomeDaFoto(caminho: string) {
  return `foto${caminho.split(/[?#]/, 1)[0].replace(/\/$/, "").replaceAll("/", "_")}`;
}

/** Associa a miniatura à capa através do caminho do produto. */
export function FotoEmTransicao({ href, children }: {
  /** Endereço canônico do produto. */
  href: string;
  /** Elemento que ocupa a área da foto. */
  children: ReactNode;
}) {
  return (
    <ViewTransition name={nomeDaFoto(href)} share="foto-produto" default="none">
      {children}
    </ViewTransition>
  );
}

/** No detalhe, o caminho atual identifica o produto sem alterar o view-model. */
export function CapaEmTransicao({ children }: { /** Foto ou palco do produto. */ children: ReactNode }) {
  return <FotoEmTransicao href={usePathname()}>{children}</FotoEmTransicao>;
}
