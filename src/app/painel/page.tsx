import { Suspense } from "react";
import { redirect } from "next/navigation";
import { listarRestaurantesAdministrados } from "@/server/auth/sessao";
import { obterDadosPainel } from "@/features/admin/services/dados-iniciais";
import { PainelView } from "@/features/admin/views/painel-view";

export const metadata = { title: "Painel do restaurante", robots: { index: false, follow: false } };

/** Carrega apenas os dados que o restaurante da sessão pode gerenciar. */
async function PainelAutenticado({ busca }: { /** Restaurante e produto pedidos na URL. */ busca: Promise<{ restaurante?: string; produto?: string }> }) {
  const [opcoes, { restaurante, produto }] = await Promise.all([listarRestaurantesAdministrados(), busca]);
  if (!opcoes.length) redirect("/painel/entrar");
  const ativo = opcoes.find(({ slug }) => slug === restaurante) ?? opcoes[0];
  const base = await obterDadosPainel(ativo.slug);
  // Com o token do Vercel Blob, o navegador envia os arquivos direto (limite de 4,5 MB por requisição).
  // ?produto= (QR do guia de escaneamento) abre a ficha desse prato direto no modelo 3D.
  return <PainelView key={ativo.slug} base={base} restaurantes={opcoes} envioDireto={!!process.env.BLOB_READ_WRITE_TOKEN}
    produtoInicial={typeof produto === "string" ? produto : undefined} />;
}

/** Expõe o painel com um limite de carregamento para o acesso ao cookie. */
export default function PainelPage({ searchParams }: { /** Parâmetros consultados no painel. */ searchParams: Promise<{ restaurante?: string; produto?: string }> }) {
  return <Suspense fallback={<p role="status">Carregando painel…</p>}><PainelAutenticado busca={searchParams} /></Suspense>;
}
