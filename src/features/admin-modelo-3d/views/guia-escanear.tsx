"use client";

// Folha "Escanear com o celular": preparar o prato, escanear com um app, exportar o GLB certo e
// QR que abre o painel no celular para enviar o arquivo e calibrar o diâmetro.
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
 * DECISÃO: nenhum app é citado pelo nome nem por botões ou modos (mudam entre versões e não
 * foram conferidos); o texto pede GLB, sem Draco/meshopt (leitor-modelo.ts recusa), texturas até
 * 2048 px (otimizar-glb.ts reduz o que passar) e metros, como a calibração espera.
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

        <section aria-labelledby={`${titulo}-preparar`} className="grid gap-2">
          <h3 id={`${titulo}-preparar`} className="font-semibold">1. Prepare o prato</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li><strong>Prato sozinho</strong> sobre a mesa: sem talheres, copos ou guardanapo encostados.</li>
            <li>Luz difusa: perto de uma janela ou em dia nublado, sem sol direto e sem flash.</li>
            <li>Fundo com textura (madeira, toalha estampada); evite superfícies lisas ou brilhantes.</li>
            <li>Deixe espaço livre em volta da mesa para dar a volta inteira no prato.</li>
          </ul>
        </section>

        <section aria-labelledby={`${titulo}-escanear`} className="grid gap-2">
          <h3 id={`${titulo}-escanear`} className="font-semibold">2. Escaneie com um app no celular</h3>
          <p>Use um app de <strong>escaneamento 3D por fotos</strong>. Há opções para Android e iPhone; antes de instalar, confira na loja se o app <strong>exporta em GLB</strong>. Planos, limites e preços mudam: confira no app.</p>
          <ul className="grid list-disc gap-1 pl-5">
            <li>Dê <strong>2 voltas completas</strong> em alturas diferentes: uma na altura do prato e outra de cima, inclinada.</li>
            <li>No modo de fotos, tire de <strong>60 a 80 fotos</strong>, com o prato inteiro no quadro e sem mexer nele.</li>
            <li>No app, recorte a mesa para sobrar só o prato: restos da mesa em volta aparecem no AR.</li>
            <li>Se o app oferecer um processamento de maior qualidade, use-o: demora mais, mas a textura sai melhor.</li>
          </ul>
        </section>

        <section aria-labelledby={`${titulo}-exportar`} className="grid gap-2">
          <h3 id={`${titulo}-exportar`} className="font-semibold">3. Exporte o arquivo certo</h3>
          <ul className="grid list-disc gap-1 pl-5">
            <li>Formato <strong>GLB</strong>: vale para Android e iPhone (o iPhone usa um arquivo gerado a partir dele).</li>
            <li><strong>Sem compressão</strong> Draco ou meshopt: se a exportação tiver essa opção, deixe desligada.</li>
            <li>Texturas de até <strong>2048 px</strong> e arquivo de até <strong>15 MB</strong>; não reduza demais os polígonos, senão a comida perde volume.</li>
            <li>Se o app pedir a unidade, escolha <strong>metros</strong>. O tamanho exato você acerta no painel, no passo 4.</li>
          </ul>
        </section>

        <section aria-labelledby={`${titulo}-enviar`} className="grid gap-2">
          <h3 id={`${titulo}-enviar`} className="font-semibold">4. Envie pelo celular e calibre</h3>
          <p>Aponte a câmera do celular para o código:</p>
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
            <li>Meça o prato com uma régua, de uma borda à outra passando pelo centro, informe o <strong>diâmetro real</strong> em <strong>Calibrar o tamanho</strong>, aplique e salve o produto.</li>
          </ol>
          <p className="text-marca-texto-suave">{produtoSlug ? "" : "Produto novo: salve-o antes (mesmo sem modelo) para o código abrir o prato direto. "}Depois de salvar pelo celular, recarregue esta página antes de editar aqui.</p>
        </section>
      </div>
    </dialog>
  </>;
}
