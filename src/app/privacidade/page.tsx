// Página /privacidade: política de privacidade (LGPD) do cardápio, ligada no rodapé.
import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { listarRestaurantes } from "@/features/cardapio/services/cardapio-service";
import { estiloDoTema } from "@/features/cardapio/view-models/cabecalho-view-model";
import { TemaRestaurante } from "@/features/cardapio/views/tema-restaurante";
import { TEMA_PADRAO, variaveisDoTema } from "@/features/cardapio/models/restaurante";
import { montarPolitica } from "@/features/privacidade/models/politica";
import { PrivacidadeView } from "@/features/privacidade/views/privacidade-view";

/** Título e descrição da aba. */
export const metadata: Metadata = {
  title: "Privacidade",
  description: "Como o cardápio digital trata câmera, estatísticas anônimas e cookies, conforme a LGPD.",
};

/**
 * Monta a política com o nome do restaurante do banco.
 * Com um restaurante só (MVP), usa o tema dele e volta para o cardápio dele;
 * com vários, tema neutro e volta para a página inicial.
 */
export default async function PrivacidadePage() {
  const restaurantes = await listarRestaurantes();
  const unico = restaurantes.length === 1 ? restaurantes[0] : null;
  const estilo = unico ? estiloDoTema(unico) : (variaveisDoTema(TEMA_PADRAO) as CSSProperties);
  return (
    <TemaRestaurante estilo={estilo}>
      <PrivacidadeView
        politica={montarPolitica(restaurantes.map((r) => r.nome))}
        voltarHref={unico ? `/${encodeURIComponent(unico.slug)}` : "/"}
      />
    </TemaRestaurante>
  );
}
