"use client";

// Folha "Escanear com o celular": apps gratuitos que exportam GLB/USDZ, dicas de captura e
// QR que abre o painel no celular para enviar o arquivo direto de lá.
import QRCode from "qrcode";
import { ScanLine, X } from "lucide-react";
import { useId, useRef, useState } from "react";

/** Props do guia. */
type PropsGuiaEscanear = {
  /** Restaurante do painel (vai no link do QR). */
  restauranteSlug: string;
  /** Nome do prato, para orientar onde enviar no celular. */
  nomeProduto?: string;
  /** Slug do produto já salvo: o QR abre a ficha dele direto no modelo 3D. */
  produtoSlug?: string;
  /** Classes do botão que abre o guia. */
  classeBotao: string;
};

/** Desenha o QR do link como SVG (mesmo método do QR de avaliação no painel). */
function svgDoQr(link: string) {
  const { modules } = QRCode.create(link, { errorCorrectionLevel: "M" });
  const trechos = Array.from(modules.data, (ativo, i) => ativo
    ? `M${i % modules.size},${Math.floor(i / modules.size)}h1v1h-1z` : "").join("");
  return { trechos, tamanho: modules.size };
}

/**
 * Botão e folha com o passo a passo para escanear um prato real.
 * DECISÃO: fotogrametria no navegador não é viável e APIs de escaneamento são pagas; o
 * restaurante usa um app gratuito no celular e envia o GLB pelo próprio painel no celular.
 * DECISÃO: os preços dos apps não são prometidos; o texto pede para conferir na loja.
 * DECISÃO: as dicas de realismo não citam nomes de modos de cada app (mudam entre versões e
 * não foram conferidos); falam do efeito: qualidade maior, textura grande, menos redução.
 */
export function GuiaEscanear({ restauranteSlug, nomeProduto, produtoSlug, classeBotao }: PropsGuiaEscanear) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [qr, setQr] = useState<{ link: string; trechos: string; tamanho: number }>();

  /** Abre a folha e monta o QR com o endereço atual do painel (só no navegador). */
  function abrir() {
    const busca = new URLSearchParams({ restaurante: restauranteSlug });
    if (produtoSlug) busca.set("produto", produtoSlug);
    const link = `${window.location.origin}/painel?${busca}`;
    setQr({ link, ...svgDoQr(link) });
    dialogo.current?.showModal();
  }

  return <>
    <button type="button" className={classeBotao} onClick={abrir}>
      <ScanLine aria-hidden="true" className="size-5 shrink-0" />Escanear com o celular
    </button>
    <dialog ref={dialogo} aria-labelledby={titulo}
      className="movimento-dialogo m-auto max-h-[90dvh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-cartao bg-marca-superficie p-0 text-marca-texto shadow-flutuante backdrop:bg-black/60"
      onClick={(evento) => { if (evento.target === evento.currentTarget) dialogo.current?.close(); }}>
      <div className="grid gap-4 p-5 text-sm leading-relaxed">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titulo} className="text-xl font-bold">Escanear o prato com o celular</h2>
          <button type="button" aria-label="Fechar" className="min-h-toque min-w-toque cursor-pointer rounded-full"
            onClick={() => dialogo.current?.close()}><X aria-hidden="true" className="mx-auto size-5" /></button>
        </div>

        <section aria-labelledby={`${titulo}-apps`} className="grid gap-2">
          <h3 id={`${titulo}-apps`} className="font-semibold">1. Instale um app de escaneamento</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li><strong>Scaniverse</strong> (Android e iPhone): exporta <strong>GLB</strong> e USDZ.</li>
            <li><strong>Polycam</strong> (Android e iPhone): tem modo gratuito com limites; confira no app quais formatos de exportação o seu plano libera.</li>
            <li><strong>Reality Composer</strong> (app da Apple, iPhone ou iPad com LiDAR e iOS 17 ou mais novo): a captura de objetos gera <strong>USDZ</strong>.</li>
          </ul>
          <p className="text-marca-texto-suave">Os preços e planos mudam: confira na loja antes de instalar. Prefira exportar <strong>GLB</strong>: é o arquivo que o painel mede e ajusta ao tamanho real; o iPhone usa um USDZ gerado a partir dele.</p>
        </section>

        <section aria-labelledby={`${titulo}-dicas`} className="grid gap-2">
          <h3 id={`${titulo}-dicas`} className="font-semibold">2. Capture o prato</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li>Luz difusa: perto de uma janela ou em dia nublado, sem sol direto e sem flash.</li>
            <li>Prato sobre uma mesa com textura (madeira, toalha estampada); evite superfícies lisas ou brilhantes.</li>
            <li>Dê <strong>2 voltas completas</strong> em alturas diferentes: uma na altura do prato e outra de cima, inclinada.</li>
            <li>No modo de fotos, tire de <strong>60 a 80 fotos</strong>, com o prato inteiro no quadro e sem mexer nele.</li>
            <li>No app, recorte a mesa para sobrar só o prato.</li>
          </ul>
          <h4 className="font-semibold">Para ficar mais realista</h4>
          <ul className="grid list-disc gap-1 pl-5">
            <li>Se o app oferecer um modo ou processamento de maior qualidade, use-o: demora mais, mas a textura sai melhor.</li>
            <li>Na exportação, escolha a textura na maior resolução que couber em 15 MB.</li>
            <li>Não reduza demais os polígonos: bordas do prato e a comida perdem volume.</li>
            <li>Sol direto e flash deixam reflexos e sombras duras gravados na textura; prefira luz difusa.</li>
            <li>Limpe o recorte: restos da mesa em volta do prato aparecem no AR.</li>
          </ul>
        </section>

        <section aria-labelledby={`${titulo}-exportar`} className="grid gap-2">
          <h3 id={`${titulo}-exportar`} className="font-semibold">3. Exporte e envie pelo celular</h3>
          <p>Exporte em <strong>GLB</strong> (Android ou iPhone) ou, no iPhone, em <strong>USDZ</strong>, com até 15 MB. Depois aponte a câmera do celular para o código:</p>
          {qr && (
            <div className="flex flex-wrap items-center gap-4">
              <svg className="block size-36 shrink-0" role="img" aria-label="QR Code do painel para abrir no celular" shapeRendering="crispEdges"
                viewBox={`-4 -4 ${qr.tamanho + 8} ${qr.tamanho + 8}`}>
                <rect x="-4" y="-4" width={qr.tamanho + 8} height={qr.tamanho + 8} fill="white" />
                <path d={qr.trechos} fill="black" />
              </svg>
              <p className="min-w-0 flex-1 wrap-anywhere text-marca-texto-suave">{qr.link}</p>
            </div>
          )}
          <ol className="grid list-decimal gap-1 pl-5">
            <li><strong>No celular, entre no painel com o mesmo e-mail e senha</strong>: o login deste computador não passa para o celular.</li>
            {produtoSlug
              ? <li>Depois de entrar, o celular abre {nomeProduto ? <strong>{nomeProduto}</strong> : "o prato"} direto no Modelo 3D: toque em <strong>Selecionar arquivo GLB</strong>.</li>
              : <li>Abra Produtos → {nomeProduto ? <strong>{nomeProduto}</strong> : "o prato"} → Modelo 3D e toque em <strong>Selecionar arquivo GLB</strong>.</li>}
            <li>Informe o diâmetro real do prato em <strong>Calibrar o tamanho</strong>, aplique e salve o produto.</li>
          </ol>
          <p className="text-marca-texto-suave">{produtoSlug ? "" : "Produto novo: salve-o antes (mesmo sem modelo) para o código abrir o prato direto. "}Depois de salvar pelo celular, recarregue esta página antes de editar aqui.</p>
        </section>
      </div>
    </dialog>
  </>;
}
