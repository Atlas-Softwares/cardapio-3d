"use client";

import { RefreshCw } from "lucide-react";
import { DialogoConfirmacao } from "@/features/admin/view-models/use-confirmacao";
import { classesPainel as css } from "@/features/admin/views/classes-painel";
import { useNovosQrs } from "../view-models/use-novos-qrs";

/** Props do botão. */
type BotaoNovosQrsProps = {
  /** Restaurante cujos QRs serão trocados. */
  restauranteSlug: string;
};

/** "Gerar novos QRs" com confirmação; o resultado é anunciado numa região viva. */
export function BotaoNovosQrs({ restauranteSlug }: BotaoNovosQrsProps) {
  const { gerar, pendente, mensagem, pedido, solicitado, responder } = useNovosQrs(restauranteSlug);
  return (
    <>
      <button type="button" className={`${css.secundario} gap-2`} disabled={pendente} onClick={() => void gerar()}>
        <RefreshCw aria-hidden="true" className="size-5" />
        {pendente ? "Gerando…" : "Gerar novos QRs"}
      </button>
      <p role="status" className={`basis-full ${mensagem?.erro ? css.erro : css.mensagem}`}>{mensagem?.texto}</p>
      {solicitado && <DialogoConfirmacao pedido={pedido} responder={responder} />}
    </>
  );
}
