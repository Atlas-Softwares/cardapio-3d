// Dados prontos para o cabeçalho do cardápio e para o tema do restaurante.
import type { CSSProperties } from "react";

import { validarLinkAvaliacao } from "../models/avaliacao";
import { variaveisDoTema, type Restaurante } from "../models/restaurante";

/** QR Code de avaliação pronto para exibir. */
export type AvaliacaoCabecalho = {
  /** Link validado de avaliação no Google (abre em nova aba). */
  url: string;
  /** QR Code em SVG, gerado no servidor. */
  qrSvg: string;
};

/** O que o cabeçalho precisa mostrar. */
export type CabecalhoViewModel = {
  /** Nome do restaurante. */
  nome: string;
  /** URL do logo. */
  logo: string;
  /** Link para o início do cardápio. */
  hrefCardapio: string;
  /** QR de avaliação; `null` quando o restaurante não tem link válido. */
  avaliacao: AvaliacaoCabecalho | null;
};

/**
 * Monta o cabeçalho a partir do restaurante e do QR já gerado.
 * O QR só aparece se houver SVG e o link continuar válido.
 */
export function montarCabecalho(restaurante: Restaurante, qrSvg: string | null): CabecalhoViewModel {
  const url = validarLinkAvaliacao(restaurante.avaliacaoGoogleUrl);
  return {
    nome: restaurante.nome,
    logo: restaurante.logo,
    hrefCardapio: `/${restaurante.slug}`,
    avaliacao: url && qrSvg ? { url, qrSvg } : null,
  };
}

/** Estilo inline com as variáveis `--marca-*` do restaurante (aplicado no layout). */
export function estiloDoTema(restaurante: Restaurante): CSSProperties {
  return variaveisDoTema(restaurante.tema) as CSSProperties;
}
