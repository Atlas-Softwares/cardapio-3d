import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PlataformaView } from "@/features/plataforma/views/plataforma-view";
import { destinoDaSessao } from "@/server/auth/destino";
import { lerSessao } from "@/server/auth/sessao";
import { listarRestaurantesDaPlataforma } from "@/server/repositorios/plataforma";

export const metadata = { title: "Plataforma", robots: { index: false, follow: false } };

/** Verifica o papel novamente ao carregar os restaurantes da plataforma. */
async function PlataformaAutenticada() {
  const destino = destinoDaSessao(await lerSessao(true));
  if (destino !== "/plataforma") redirect(destino);
  return <PlataformaView restaurantes={await listarRestaurantesDaPlataforma()} />;
}

/** Abre a área da plataforma com as leituras autenticadas dentro de Suspense. */
export default function PlataformaPage() {
  return <Suspense fallback={<p role="status">Carregando plataforma…</p>}><PlataformaAutenticada /></Suspense>;
}
