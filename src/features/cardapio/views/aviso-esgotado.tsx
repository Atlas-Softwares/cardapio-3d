"use client";

// Aviso "Esgotado hoje" na página do prato. Confere o dia no navegador: a marcação de ontem
// some sozinha mesmo que a página tenha vindo de um cache antigo.
import { Ban } from "lucide-react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import { estaEsgotado } from "../models/disponibilidade";
import { useHojeNoBrasil } from "../view-models/use-hoje-no-brasil";

/** Props do aviso. */
type AvisoEsgotadoProps = {
  /** Dia (Brasília) da marcação de esgotado; ausente se o prato está disponível. */
  esgotadoEm?: string;
};

/**
 * Mostra que o prato acabou hoje.
 * DECISÃO: a página continua com o 3D e o "Ver na minha mesa": o cliente pode conhecer o prato
 * para outro dia, e o aviso fica logo abaixo do preço, antes de qualquer ação.
 */
export function AvisoEsgotado({ esgotadoEm }: AvisoEsgotadoProps) {
  const hoje = useHojeNoBrasil();
  const { t } = useIdioma();
  if (!estaEsgotado(esgotadoEm, hoje)) return null;
  return (
    <p className="flex items-start gap-2 rounded-controle border border-marca-borda bg-marca-superficie-2 p-3 text-sm text-marca-texto">
      <Ban aria-hidden="true" className="size-5 shrink-0" />
      <span><strong className="font-semibold">{t.cardapio.esgotado}.</strong> {t.produto.esgotadoTexto}</span>
    </p>
  );
}
