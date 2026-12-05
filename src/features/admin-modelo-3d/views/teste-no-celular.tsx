import Image from "next/image";
import { useEffect, useState } from "react";

/** Identificadores usados para montar a URL pública na origem do navegador. */
type PropsTesteNoCelular = {
  /** Identificador do restaurante na URL. */
  restauranteSlug: string;
  /** Identificador do produto na URL. */
  produtoSlug?: string;
};

/** Formato dos identificadores públicos do cardápio. */
const slugPublico = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Gera o QR Code do produto no cliente e apresenta o roteiro de teste físico. */
export function TesteNoCelular({ restauranteSlug, produtoSlug }: PropsTesteNoCelular) {
  const [qr, setQr] = useState<{ caminho: string; url: string; imagem?: string }>();
  const caminho = produtoSlug && slugPublico.test(restauranteSlug) && slugPublico.test(produtoSlug)
    ? `/${restauranteSlug}/${produtoSlug}`
    : undefined;
  const qrAtual = qr?.caminho === caminho ? qr : undefined;

  useEffect(() => {
    if (!caminho) return;
    let ativo = true;
    const url = new URL(caminho, window.location.origin).href;
    void import("qrcode").then(({ default: QRCode }) =>
      QRCode.toDataURL(url, { width: 180, margin: 4, errorCorrectionLevel: "M" }),
    ).then((imagem) => {
      if (ativo) setQr({ caminho, url, imagem });
    }).catch(() => {
      if (ativo) setQr({ caminho, url });
    });
    return () => { ativo = false; };
  }, [caminho]);

  return (
    <details className="space-y-3 border-t border-stone-300 pt-4">
      <summary className="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">
        Testar no celular
      </summary>
      {qrAtual ? (
        <div className="space-y-2">
          {qrAtual.imagem ? (
            <Image src={qrAtual.imagem} alt="QR Code da página pública do produto" width={180} height={180} unoptimized />
          ) : <p role="status">QR Code indisponível. Abra o link do produto.</p>}
          <a href={qrAtual.url} className="break-all underline focus-visible:outline-2">
            Abrir página pública do produto
          </a>
        </div>
      ) : (
        <p className="text-sm">
          {caminho ? "Gerando QR Code do produto…" : "O QR Code estará disponível quando o produto tiver um endereço público."}
        </p>
      )}
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Abra a página pública em HTTPS e confira se ela já usa o arquivo que você quer testar.</li>
        <li>No Android compatível ou no Safari do iPhone, toque em “Ver na minha mesa” e aponte a câmera para uma mesa.</li>
        <li>Coloque o modelo sobre a mesa e compare com um prato real medido.</li>
        <li>Ande em volta para conferir se o modelo permanece no lugar e volte ao cardápio.</li>
      </ol>
    </details>
  );
}
