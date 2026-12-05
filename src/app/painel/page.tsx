import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_PAINEL, lerSessao } from "@/features/admin/services/autenticacao";
import { obterDadosPainel } from "@/features/admin/services/dados-iniciais";
import { PainelView } from "@/features/admin/views/painel-view";

export const metadata = { title: "Painel do restaurante", robots: { index: false, follow: false } };

/** Carrega apenas os dados que o restaurante da sessão pode gerenciar. */
async function PainelAutenticado() {
  const usuario = lerSessao((await cookies()).get(COOKIE_PAINEL)?.value);
  if (!usuario) redirect("/painel/entrar");
  const base = await obterDadosPainel(usuario, usuario.restauranteSlug);
  return <PainelView usuario={usuario} base={base} />;
}

/** Expõe o painel com um limite de carregamento para o acesso ao cookie. */
export default function PainelPage() {
  return <Suspense fallback={<p role="status">Carregando painel…</p>}><PainelAutenticado /></Suspense>;
}
