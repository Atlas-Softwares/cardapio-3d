"use client";

// Página de detalhe do produto (docs/DESIGN.md, seção 6, telas 2 a 7): nome, preço e
// descrição; com modelo 3D, o palco do visualizador no lugar da foto, as medidas reais
// e a barra fixa "Ver na minha mesa"; sem modelo, só a foto (ESCOPO item 5).
// Componente de cliente para nome, descrição e textos fixos seguirem o idioma escolhido.
import { ArrowLeft, Info, Ruler } from "lucide-react";
import Image from "next/image";
import { LinkVoltarCardapio as Link } from "../view-models/link-voltar-cardapio";

import { Visualizador3D } from "@/features/visualizador-3d/views/visualizador-3d";
import type { ProdutoDoEvento } from "@/features/estatisticas/models/evento";
import { EventoDeVista } from "@/features/estatisticas/views/evento-de-vista";
import type { DadosCompartilhamento } from "@/features/compartilhar/models/compartilhamento";
import { BotaoCompartilhar } from "@/features/compartilhar/views/botao-compartilhar";
import { traduzirCampo } from "@/features/idiomas/models/idiomas";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

import type { FotoProduto } from "../models/produto";
import type { DetalheProdutoViewModel, ModeloProdutoViewModel } from "../view-models/produto-view-model";
import { AvisoEsgotado } from "./aviso-esgotado";
import { TituloProduto } from "./titulo-produto";
import { CapaEmTransicao, TransicaoCardapio } from "./transicoes-cardapio";

/** Props da página do produto. */
type ProdutoViewProps = {
  /** Dados prontos do produto. */
  produto: DetalheProdutoViewModel;
  /** Título, texto e link do botão "Compartilhar"; sem ele o botão não aparece. */
  compartilhamento?: DadosCompartilhamento;
};

/** Props da seção 3D. */
type SecaoModeloProps = {
  /** Nome do produto no idioma atual (descrição acessível do modelo). */
  nome: string;
  /** Foto do produto: vira a capa do palco quando o modelo não tem uma própria. */
  foto: FotoProduto;
  /** Dados do modelo utilizável. */
  modelo: ModeloProdutoViewModel;
  /** Identidade pública do prato usada pelos controles 3D. */
  contextoEvento: ProdutoDoEvento;
};

/** Seção 3D: palco do visualizador, medidas reais e origem do modelo. */
function SecaoModelo({ nome, foto, modelo, contextoEvento }: SecaoModeloProps) {
  const { t } = useIdioma();
  return (
    <section aria-label={t.produto.pratoEm3d} className="flex flex-col gap-5">
      {/* Visualizador 3D + AR (features/visualizador-3d): mostra a capa primeiro e só
          baixa o GLB quando o cliente toca em "Girar em 3D" ou "Ver na minha mesa"
          (docs/ESCOPO.md, item 6). */}
      <div data-slot="visualizador-3d" data-glb={modelo.modelo.glbUrl} >
        <Visualizador3D
          modelo={{ ...modelo.modelo, posterUrl: modelo.modelo.posterUrl || foto.url }}
          nome={nome}
          descricaoCapa={foto.descricao}
          barraFixa
          capaPrioritaria
          legendaCapa={foto.ilustrativa ? t.produto.imagemIlustrativa : undefined}
          animarCapa
          contextoEvento={contextoEvento}
        />
      </div>
      {modelo.aproximado && (
        <p className="rounded-controle border border-marca-borda p-3 text-sm">
          {t.produto.aproximado}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Ruler aria-hidden="true" className="size-5" />
          {t.produto.tamanhoReal}
        </h2>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {modelo.medidas.map((medida) => (
            <div key={medida.chave} className="flex flex-col gap-1 rounded-controle bg-marca-superficie-2 px-2 py-3">
              <dt className="text-sm text-marca-texto-suave">{t.produto.medidas[medida.chave]}</dt>
              <dd className="text-xl leading-6 font-bold">{medida.valor}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-marca-texto-suave">{t.produto.escala[modelo.modelo.validacaoEscala]}.</p>
      </div>

      {modelo.demonstrativo && (
        <p className="rounded-controle border border-marca-borda p-3 text-sm">
          {t.produto.demonstrativo}
        </p>
      )}
      {modelo.credito && <p className="text-xs text-marca-texto-suave">{t.produto.credito} {modelo.credito}</p>}
    </section>
  );
}

/** Página do produto; sem modelo utilizável, mostra só a foto. */
export function ProdutoView({ produto, compartilhamento }: ProdutoViewProps) {
  const { idioma, t } = useIdioma();
  const nome = traduzirCampo(produto.nome, produto.traducoes, idioma, "nome");
  const descricao = traduzirCampo(produto.descricao, produto.traducoes, idioma, "descricao");
  const conteudo = (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-4 pb-10">
      <EventoDeVista contexto={produto.contextoEvento} />
      {/* Texto visível curto ("Cardápio", como no Figma); o nome acessível diz a ação e
          contém o texto visível (WCAG 2.5.3, quem usa comando de voz fala "Cardápio"). */}
      <Link
        href={produto.hrefVoltar}
        transitionTypes={["voltar-cardapio"]}
        aria-label={t.produto.voltarAoCardapio}
        className="-ml-2 inline-flex min-h-toque w-fit items-center gap-2 rounded-full px-2 font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
      >
        <ArrowLeft aria-hidden="true" className="size-5 text-marca-foco" />
        {t.produto.cardapio}
      </Link>

      <div className="flex flex-col gap-2">
        <TituloProduto>{nome}</TituloProduto>
        {/* Preço em letra grande (≥ 24 px, 800): a cor de foco tem ≥ 3:1, o mínimo para texto grande. */}
        <p className="font-letreiro text-3xl leading-8 text-marca-foco">{produto.preco}</p>
        <AvisoEsgotado esgotadoEm={produto.esgotadoEm} />
        <p className="leading-relaxed text-marca-texto-suave">{descricao}</p>
        {/* Logo abaixo do texto: quem quer mandar o prato a alguém decide depois de ler. */}
        {compartilhamento && <div className="pt-1"><BotaoCompartilhar dados={compartilhamento} /></div>}
      </div>

      {produto.modelo ? (
        <SecaoModelo nome={nome} foto={produto.foto} modelo={produto.modelo} contextoEvento={produto.contextoEvento} />
      ) : (
        <figure className="flex flex-col gap-2">
          <CapaEmTransicao>
            <Image
              src={produto.foto.url}
              alt={produto.foto.descricao}
              width={400}
              height={300}
              // Foto principal (LCP): carrega já, com prioridade alta. Sem loading="eager"
              // o next/image marca lazy e o navegador adia a imagem mais importante.
              loading="eager"
              fetchPriority="high"
              // Largura real exibida: tela inteira menos o padding (px-4), até max-w-3xl.
              // Só faz diferença para fotos JPG/PNG/WebP otimizadas; SVG vai como está.
              sizes="(min-width: 768px) 736px, calc(100vw - 2rem)"
              className="aspect-[4/3] w-full rounded-cartao bg-marca-superficie-2 object-cover"
            />
          </CapaEmTransicao>
          {produto.foto.ilustrativa && (
            <figcaption className="text-xs text-marca-texto-suave">{t.produto.imagemIlustrativa}</figcaption>
          )}
        </figure>
      )}
      <section aria-labelledby="dietas-e-alergenicos" className="grid gap-3 rounded-cartao border border-marca-borda bg-marca-superficie p-4">
        <h2 id="dietas-e-alergenicos" className="text-lg leading-6 font-semibold">{t.produto.dietasEAlergenicos}</h2>
        <dl className="grid gap-2">
          <div>
            <dt className="font-semibold">{t.produto.dietas}</dt>
            <dd className="text-marca-texto-suave">{produto.dietas?.length
              ? produto.dietas.map((dieta) => t.dieta[dieta]).join(", ") : t.produto.dietasNaoInformadas}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t.produto.contem}</dt>
            <dd className="text-marca-texto-suave">{produto.alergenos?.length
              ? produto.alergenos.map((alergeno) => t.alergeno[alergeno]).join(", ") : t.produto.alergenicosNaoInformados}</dd>
          </div>
        </dl>
        <p className="movimento-aparecer flex items-start gap-2 rounded-controle bg-status-info-fundo p-3 text-sm text-status-info-texto">
          <Info aria-hidden="true" className="size-5 shrink-0 text-status-info-icone" />
          {t.produto.avisoAlergia}
        </p>
      </section>
    </main>
  );
  return <TransicaoCardapio>{conteudo}</TransicaoCardapio>;
}
