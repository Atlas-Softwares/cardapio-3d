import { Suspense } from "react";
import { redirect } from "next/navigation";
import { destinoDaSessao } from "@/server/auth/destino";
import { lerSessao } from "@/server/auth/sessao";
import { TrocarSenhaView } from "@/features/admin/views/trocar-senha-view";

export const metadata = { title: "Crie sua senha", robots: { index: false, follow: false } };

/** Exibe o formulário somente após login com uma credencial provisória. */
async function TrocaAutenticada() {
  const sessao = await lerSessao(true);
  if (!sessao?.trocaObrigatoria) redirect(destinoDaSessao(sessao));
  return <TrocarSenhaView />;
}

/** Página do primeiro acesso, com suspensão durante a leitura da sessão. */
export default function TrocarSenhaPage() {
  return <Suspense fallback={<p role="status">Carregando…</p>}><TrocaAutenticada /></Suspense>;
}
