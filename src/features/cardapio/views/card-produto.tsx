// Card de um produto na lista do cardápio.
import { Rotate3d } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import type { CardProdutoViewModel } from "../view-models/cardapio-view-model";

/** Props do card. */
type CardProdutoProps = {
  /** Dados prontos do produto. */
  produto: CardProdutoViewModel;
  /** Carrega a foto já (cards visíveis ao abrir a página); os demais ficam lazy. */
  prioritario?: boolean;
};

/** Card inteiro clicável: foto, nome, preço e o selo "Ver em 3D" quando há AR. */
export function CardProduto({ produto, prioritario = false }: CardProdutoProps) {
  return (
    <Link
      href={produto.href}
      className="flex overflow-hidden rounded-xl border border-marca-texto/10 bg-marca-texto/5 transition-colors hover:bg-marca-texto/10"
    >
      <div className="relative w-32 shrink-0 sm:w-40">
        <Image
          src={produto.foto.url}
          alt={produto.foto.descricao}
          width={400}
          height={300}
          loading={prioritario ? "eager" : "lazy"}
          // A foto ocupa w-32 (128 px) no celular e sm:w-40 (160 px) a partir de 640 px.
          sizes="(min-width: 640px) 160px, 128px"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3">
        <h3 className="font-medium leading-snug">{produto.nome}</h3>
        <p className="font-semibold">{produto.preco}</p>
        {produto.ver3d && (
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-marca-secundaria px-2 py-0.5 text-xs font-semibold text-(--marca-sobre-secundaria)">
            <Rotate3d aria-hidden="true" className="size-3.5" />
            Ver em 3D
          </span>
        )}
      </div>
    </Link>
  );
}
