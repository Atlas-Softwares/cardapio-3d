// Card de um produto na lista do cardápio (Figma: componente "Card de produto").
import { Ban, Leaf, Rotate3d } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { MouseEventHandler } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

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
  const { t } = useIdioma();
  return (
    <span className="movimento-aparecer inline-flex shrink-0 items-center gap-1 rounded-full bg-marca-secundaria px-2 py-1 text-xs leading-4 font-semibold tracking-[0.2px] whitespace-nowrap text-marca-sobre-secundaria">
      <Rotate3d aria-hidden="true" className="giro-icone size-3.5" />
      {t.cardapio.seloEm3d}
    </span>
  );
}

/**
 * Selo "Esgotado hoje": texto de verdade (entra no nome do link para leitores de tela),
 * com o contraste normal do texto; quem esmaece é só a foto.
 */
function SeloEsgotado() {
  const { t } = useIdioma();
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-marca-borda bg-marca-superficie-2 px-2 py-1 text-xs leading-4 font-semibold whitespace-nowrap text-marca-texto">
      <Ban aria-hidden="true" className="size-3.5" />
      {t.cardapio.esgotado}
    </span>
  );
}

/**
 * Card inteiro clicável (mín. 144 px de altura): foto de 128 px (144 px em telas largas) à esquerda; nome em
 * até 2 linhas, descrição em 1, preço e o selo à direita.
 */
export function CardProduto({ produto, href = produto.href, prioritario = false, primeiraFoto = false, aoAbrir }: CardProdutoProps) {
  const { t } = useIdioma();
  const dietas = produto.dietas ?? [];
  return (
    <Link
      href={href}
      onClick={aoAbrir}
      prefetch={href === produto.href ? undefined : false}
      transitionTypes={["abrir-produto"]}
      data-esgotado={produto.esgotado || undefined}
      className="card-prato revelar-ao-rolar flex min-h-36 overflow-hidden rounded-cartao border border-marca-borda bg-marca-superficie focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
    >
      <FotoEmTransicao href={produto.href}>
        <div className="relative w-32 shrink-0 self-stretch bg-marca-superficie-2 sm:w-36">
          <Image
            src={produto.foto.url}
            alt={produto.foto.descricao}
            fill
            loading={prioritario ? "eager" : "lazy"}
            fetchPriority={primeiraFoto ? "high" : undefined}
            // A foto ocupa 128 px (w-32) no celular e 144 px (sm:w-36) a partir de 640 px.
            sizes="(min-width: 640px) 144px, 128px"
            // Esgotado hoje: foto esmaecida e em tons de cinza; o texto mantém o contraste.
            className={`foto-card object-cover ${produto.esgotado ? "opacity-50 grayscale" : ""}`}
          />
        </div>
      </FotoEmTransicao>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3">
        <h3 className="line-clamp-2 font-letreiro text-xl leading-6">{produto.nome}</h3>
        {produto.descricao && (
          <p className="truncate text-sm leading-5 text-marca-texto-suave">{produto.descricao}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-letreiro text-xl leading-6 whitespace-nowrap">{produto.preco}</p>
          {/* DECISÃO: esgotado hoje troca o selo 3D (um selo por card); o filtro "Em 3D" continua valendo. */}
          {produto.esgotado ? <SeloEsgotado /> : produto.tem3d && <Selo3D />}
        </div>
        {dietas.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {dietas.slice(0, 2).map((dieta) => (
              <span key={dieta} className="movimento-aparecer inline-flex items-center gap-1 rounded-full bg-marca-superficie-2 px-2 py-0.5 text-xs font-semibold text-marca-texto">
                <Leaf aria-hidden="true" className="size-3 shrink-0" />
                {t.dieta[dieta]}
              </span>
            ))}
            {dietas.length > 2 && (
              <span className="rounded-full bg-marca-superficie-2 px-2 py-0.5 text-xs font-semibold">
                <span aria-hidden="true">+{dietas.length - 2}</span>
                <span className="sr-only">{t.cardapio.maisDietas(dietas.length - 2)}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
