// Layout do cardápio de um restaurante: aplica o tema white-label e mostra o
// cabeçalho com o QR de avaliação em todas as páginas do restaurante.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { listarRestaurantes, obterRestaurante } from "@/features/cardapio/services/cardapio-service";
import { gerarQrAvaliacaoSvg } from "@/features/cardapio/services/qr-avaliacao";
import { estiloDoTema, montarCabecalho } from "@/features/cardapio/view-models/cabecalho-view-model";
import { metadadosNaoEncontrado, metadadosRestaurante } from "@/features/cardapio/view-models/metadados-view-model";
import { comCompartilhamento } from "@/features/compartilhar/view-models/metadados-compartilhamento";
import { CabecalhoRestaurante } from "@/features/cardapio/views/cabecalho-restaurante";
import { TemaRestaurante } from "@/features/cardapio/views/tema-restaurante";
import { RodapeCardapio } from "@/features/privacidade/views/rodape-cardapio";
import { idiomasAtivos } from "@/features/idiomas/models/idiomas";
import { ProvedorIdioma } from "@/features/idiomas/view-models/contexto-idioma";

/** Parâmetros da rota /[restaurante]. */
type ParamsRestaurante = Promise<{ restaurante: string }>;

/** Props do layout. */
type RestauranteLayoutProps = {
  /** Página do cardápio ou do produto. */
  children: ReactNode;
  /** Slug do restaurante na URL. */
  params: ParamsRestaurante;
};

/**
 * Pré-gera as rotas de todos os restaurantes conhecidos. Com Cache Components a
 * lista não pode ser vazia; slugs fora dela são renderizados na primeira visita
 * (e caem em notFound() se não existirem).
 */
export async function generateStaticParams() {
  const restaurantes = (await listarRestaurantes()).map((r) => ({ restaurante: r.slug }));
  // DECISÃO: banco sem restaurante publicado não pode quebrar o build (Cache Components exige
  // ao menos um parâmetro). "-" nunca é um slug válido e responde 404.
  return restaurantes.length ? restaurantes : [{ restaurante: "-" }];
}

/** Título, descrição e prévia de compartilhamento do restaurante. */
export async function generateMetadata({ params }: { params: ParamsRestaurante }): Promise<Metadata> {
  const restaurante = await obterRestaurante((await params).restaurante);
  return restaurante
    ? comCompartilhamento(metadadosRestaurante(restaurante), `/${encodeURIComponent(restaurante.slug)}`)
    : metadadosNaoEncontrado();
}

/** Layout com tema, cabeçalho (logo, nome), QR de avaliação e rodapé com o link de privacidade; slug inexistente → 404. */
export default async function RestauranteLayout({ children, params }: RestauranteLayoutProps) {
  const { restaurante: slug } = await params;
  const restaurante = await obterRestaurante(slug);
  if (!restaurante) notFound();

  const qrSvg = await gerarQrAvaliacaoSvg(restaurante.avaliacaoGoogleUrl);

  return (
    <TemaRestaurante estilo={estiloDoTema(restaurante)}>
      {/* Idioma escolhido no cliente (?lang, aba, navegador); o HTML pré-renderizado sai em português.
          Com IDIOMAS_LIGADOS desligado (MVP só em português), nenhum extra vale e ?lang= é ignorado. */}
      <ProvedorIdioma habilitados={idiomasAtivos(restaurante.idiomas)}>
        <CabecalhoRestaurante cabecalho={montarCabecalho(restaurante, qrSvg)} />
        {children}
        <RodapeCardapio />
      </ProvedorIdioma>
    </TemaRestaurante>
  );
}
