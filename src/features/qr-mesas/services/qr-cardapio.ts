import "server-only";
// Geração do QR Code do cardápio no servidor (mesma biblioteca do QR de avaliação).
import QRCode from "qrcode";

/**
 * Gera o QR Code do endereço do cardápio como texto SVG.
 * Preto sobre branco e correção "M" para a câmera ler mesmo com a folha amassada.
 */
export async function gerarQrCardapioSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });
}
