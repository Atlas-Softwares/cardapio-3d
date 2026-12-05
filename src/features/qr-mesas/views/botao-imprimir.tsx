"use client";

import { Printer } from "lucide-react";
import { classesPainel as css } from "@/features/admin/views/classes-painel";

/** Abre a janela de impressão do navegador. */
export function BotaoImprimir() {
  return (
    <button type="button" className={`${css.botao} gap-2`} onClick={() => window.print()}>
      <Printer aria-hidden="true" className="size-5" />
      Imprimir
    </button>
  );
}
