import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { listarRestaurantesAdministrados } from "@/server/auth/sessao";
import { lerCopias, origemDoSite, urlDoCardapio } from "@/features/qr-mesas/models/qr-mesas";
import { gerarQrCardapioSvg } from "@/features/qr-mesas/services/qr-cardapio";
import { QrMesasView } from "@/features/qr-mesas/views/qr-mesas-view";

export const metadata = { title: "QR das mesas", robots: { index: false, follow: false } };

/** Parâmetros aceitos na URL da página. */
type BuscaQrMesas = { /** Restaurante administrado. */ restaurante?: string; /** Cópias por folha. */ copias?: string };

/** Gera o QR só para um restaurante que a sessão administra. */
async function QrMesasAutenticado({ busca }: { /** Parâmetros da URL. */ busca: Promise<BuscaQrMesas> }) {
  const [opcoes, { restaurante, copias }, cabecalhos] = await Promise.all([listarRestaurantesAdministrados(), busca, headers()]);
  if (!opcoes.length) redirect("/painel/entrar");
  const ativo = opcoes.find(({ slug }) => slug === restaurante) ?? opcoes[0];
  const url = urlDoCardapio(origemDoSite(cabecalhos), ativo.slug);
  return <QrMesasView restauranteSlug={ativo.slug} restauranteNome={ativo.nome} url={url}
    qrSvg={await gerarQrCardapioSvg(url)} copias={lerCopias(copias)} />;
}

/** Página imprimível do QR do cardápio, com a sessão lida dentro de Suspense. */
export default function QrMesasPage({ searchParams }: { /** Parâmetros da URL. */ searchParams: Promise<BuscaQrMesas> }) {
  return <Suspense fallback={<p role="status">Carregando QR…</p>}><QrMesasAutenticado busca={searchParams} /></Suspense>;
}
