"use client";

// Status lido pelo leitor de tela enquanto o cardápio ou o prato carregam, no idioma escolhido.
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

/** Props do aviso. */
type AvisoCarregandoProps = {
  /** O que está carregando: a lista do cardápio ou a página do prato. */
  alvo: "cardapio" | "produto";
};

/** Folha de cliente dentro do esqueleto (server component), só para o texto seguir o idioma. */
export function AvisoCarregando({ alvo }: AvisoCarregandoProps) {
  const { t } = useIdioma();
  return (
    <p className="sr-only" role="status">
      {alvo === "cardapio" ? t.cardapio.carregando : t.produto.carregando}
    </p>
  );
}
