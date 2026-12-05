// Card de um produto na lista do cardápio (Figma: componente "Card de produto").
import { Rotate3d } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { MouseEventHandler } from "react";

import type { CardProdutoViewModel } from "../view-models/cardapio-view-model";
import { FotoEmTransicao } from "./transicoes-cardapio";

/** Props do card. */
type CardProdutoProps = {
  /** Dados prontos do produto. */
  produto: CardProdutoViewModel;
  /** Link com os filtros atuais para restaurar a lista na volta. */
  href?: string;
  /** Carrega a foto já (cards visíveis ao abrir a página); os demais ficam lazy. */
  prioritario?: boolean;
  /** Dá prioridade de rede à primeira foto da lista. */
  primeiraFoto?: boolean;
  /** Chamado ao tocar no card, antes da navegação (guarda posição e foco). */
  aoAbrir?: MouseEventHandler<HTMLAnchorElement>;
};

/**
 * Selo informativo "Disponível em 3D". Não é botão: o card inteiro é o link, e a
 * ação de abrir o 3D fica na página do prato (auditoria C2).
 */
function Selo3D() {
  return (
    <span className="movimento-aparecer inline-flex shrink-0 items-center gap-1 rounded-full bg-marca-secundaria px-2 py-1 text-xs leading-4 font-semibold tracking-[0.2px] whitespace-nowrap text-marca-sobre-secundaria">
      <Rotate3d aria-hidden="true" className="size-3.5" />
      Disponível em 3D
    </span>
  );
}

/**
 * Card inteiro clicável (mín. 120 px de altura): foto de 112 px à esquerda; nome em
 * até 2 linhas, descrição em 1, preço e o selo à direita.
 */
export function CardProduto({ produto, href = produto.href, prioritario = false, primeiraFoto = false, aoAbrir }: CardProdutoProps) {
  return (
    <Link
      href={href}
      onClick={aoAbrir}
      prefetch={href === produto.href ? undefined : false}
      transitionTypes={["abrir-produto"]}
      className="flex min-h-30 overflow-hidden rounded-cartao border border-marca-borda bg-marca-superficie shadow-cartao focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
    >
      <FotoEmTransicao href={produto.href}>
        <div className="relative w-28 shrink-0 self-stretch bg-marca-superficie-2">
          <Image
            src={produto.foto.url}
            alt={produto.foto.descricao}
            fill
            loading={prioritario ? "eager" : "lazy"}
            fetchPriority={primeiraFoto ? "high" : undefined}
            // A foto ocupa sempre 112 px de largura (w-28), em qualquer tela.
            sizes="112px"
            className="object-cover"
          />
        </div>
      </FotoEmTransicao>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3">
        <h3 className="line-clamp-2 text-base leading-[22px] font-semibold">{produto.nome}</h3>
        {produto.descricao && (
          <p className="truncate text-sm leading-5 text-marca-texto-suave">{produto.descricao}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg leading-6 font-bold whitespace-nowrap">{produto.preco}</p>
          {produto.tem3d && <Selo3D />}
        </div>
      </div>
    </Link>
  );
}
