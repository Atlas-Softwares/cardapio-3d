import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { listarRestaurantesAdministrados } from "@/server/auth/sessao";
import { lerConfiguracaoMesas } from "@/server/repositorios/chamados";
import { lerCopias, numerosDasMesas, origemDoSite, urlDaMesa, urlDoCardapio } from "@/features/qr-mesas/models/qr-mesas";
import { gerarQrCardapioSvg } from "@/features/qr-mesas/services/qr-cardapio";
import { QrMesasView } from "@/features/qr-mesas/views/qr-mesas-view";

export const metadata = { title: "QR das mesas", robots: { index: false, follow: false } };

/** Parâmetros aceitos na URL da página. */
type BuscaQrMesas = { /** Restaurante administrado. */ restaurante?: string; /** Cartões por folha. */ copias?: string };

/** Gera um QR por mesa só para um restaurante que a sessão administra. */
async function QrMesasAutenticado({ busca }: { /** Parâmetros da URL. */ busca: Promise<BuscaQrMesas> }) {
  const [opcoes, { restaurante, copias }, cabecalhos] = await Promise.all([listarRestaurantesAdministrados(), busca, headers()]);
  if (!opcoes.length) redirect("/painel/entrar");
  const ativo = opcoes.find(({ slug }) => slug === restaurante) ?? opcoes[0];
  const origem = origemDoSite(cabecalhos);
  const configuracao = await lerConfiguracaoMesas(ativo.slug);
  // DECISÃO: todos os cartões saem numa página só (até 999 QRs gerados no servidor) e a
  // impressão separa as folhas. Sem paginação: imprimir todas as mesas é o caso comum.
  const cartoes = await Promise.all(numerosDasMesas(configuracao?.quantidade ?? 1).map(async (mesa) => {
    const url = urlDaMesa(origem, ativo.slug, mesa);
    return { mesa, url, qrSvg: await gerarQrCardapioSvg(url) };
  }));
  return <QrMesasView restauranteSlug={ativo.slug} restauranteNome={ativo.nome} url={urlDoCardapio(origem, ativo.slug)}
    cartoes={cartoes} copias={lerCopias(copias)} />;
}

/** Página imprimível dos QRs das mesas, com a sessão lida dentro de Suspense. */
export default function QrMesasPage({ searchParams }: { /** Parâmetros da URL. */ searchParams: Promise<BuscaQrMesas> }) {
  return <Suspense fallback={<p role="status">Carregando QR…</p>}><QrMesasAutenticado busca={searchParams} /></Suspense>;
}
