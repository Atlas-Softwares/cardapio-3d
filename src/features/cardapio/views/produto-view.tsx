// Página de detalhe do produto: foto, preço, descrição e, quando houver modelo,
// o espaço do visualizador 3D e as medidas físicas.
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import type { DetalheProdutoViewModel, ModeloProdutoViewModel } from "../view-models/produto-view-model";

/** Props da página do produto. */
type ProdutoViewProps = {
  /** Dados prontos do produto. */
  produto: DetalheProdutoViewModel;
};

/** Props da seção 3D. */
type SecaoModeloProps = {
  /** Nome do produto (texto alternativo da capa). */
  nome: string;
  /** Dados do modelo utilizável. */
  modelo: ModeloProdutoViewModel;
};

/** Seção 3D: ponto de encaixe do visualizador, medidas reais e origem do modelo. */
function SecaoModelo({ nome, modelo }: SecaoModeloProps) {
  return (
    <section aria-labelledby="titulo-3d" className="flex flex-col gap-3">
      <h2 id="titulo-3d" className="text-lg font-semibold">
        Veja em 3D
      </h2>

      {/*
        PONTO DE ENCAIXE DO VISUALIZADOR 3D (feat/visualizador-ar).
        O maestro troca o conteúdo deste div pelo componente Visualizador3D, passando
        `modelo.modelo` (Modelo3D: glbUrl, usdzUrl, posterUrl, dimensoes, arHabilitado),
        `modelo.arDisponivel` e o nome do produto. Até lá mostra só a capa do modelo,
        que também é o que deve aparecer antes do GLB carregar (docs/ESCOPO.md, item 6).
      */}
      <div
        data-slot="visualizador-3d"
        data-glb={modelo.modelo.glbUrl}
        className="relative aspect-square w-full overflow-hidden rounded-xl bg-marca-texto/5"
      >
        <Image
          src={modelo.modelo.posterUrl}
          alt={`Capa do modelo 3D: ${nome}`}
          width={400}
          height={300}
          className="h-full w-full object-contain"
        />
      </div>

      <div>
        <h3 className="font-medium">Tamanho real</h3>
        <dl className="mt-1 grid grid-cols-3 gap-2 text-center">
          {modelo.medidas.map((medida) => (
            <div key={medida.rotulo} className="rounded-lg bg-marca-texto/5 p-2">
              <dt className="text-xs text-marca-texto/70">{medida.rotulo}</dt>
              <dd className="font-semibold">{medida.valor}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-marca-texto/70">{modelo.situacaoEscala}.</p>
      </div>

      {modelo.demonstrativo && (
        <p className="rounded-lg border border-marca-texto/15 p-3 text-sm">
          Modelo demonstrativo: mostra como um alimento aparece na mesa, mas não reproduz o prato servido.
        </p>
      )}
      {modelo.credito && <p className="text-xs text-marca-texto/70">Crédito: {modelo.credito}</p>}
    </section>
  );
}

/** Página do produto; sem modelo utilizável, mostra só a foto. */
export function ProdutoView({ produto }: ProdutoViewProps) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pb-10 pt-4">
      <Link
        href={produto.hrefVoltar}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-marca-texto/15 px-4 text-sm font-medium hover:bg-marca-texto/5"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar ao cardápio
      </Link>

      <figure className="overflow-hidden rounded-xl bg-marca-texto/5">
        <Image
          src={produto.foto.url}
          alt={produto.foto.descricao}
          width={400}
          height={300}
          fetchPriority="high"
          className="aspect-[4/3] w-full object-cover"
        />
        {produto.foto.ilustrativa && (
          <figcaption className="px-3 py-1.5 text-xs text-marca-texto/70">Imagem ilustrativa</figcaption>
        )}
      </figure>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold leading-tight">{produto.nome}</h1>
        <p className="text-xl font-semibold">{produto.preco}</p>
        <p className="leading-relaxed text-marca-texto/85">{produto.descricao}</p>
      </div>

      {produto.modelo && <SecaoModelo nome={produto.nome} modelo={produto.modelo} />}
    </main>
  );
}
