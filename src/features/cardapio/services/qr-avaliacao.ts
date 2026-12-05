// Geração do QR Code de avaliação no Google, feita no servidor (docs/ESCOPO.md, item 7).
import QRCode from "qrcode";

import { validarLinkAvaliacao } from "../models/avaliacao";

/**
 * Gera o QR Code do link de avaliação como texto SVG.
 * Devolve `null` quando o link falta ou é recusado pela validação: o QR some.
 * Cores fixas preto sobre branco (e não as da marca) para garantir a leitura pela câmera.
 */
export async function gerarQrAvaliacaoSvg(url: string | null | undefined): Promise<string | null> {
  const link = validarLinkAvaliacao(url);
  if (!link) return null;
  return QRCode.toString(link, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });
}
