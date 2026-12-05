// QR Code clicável de avaliação no Google (canto superior direito do cardápio).
import type { AvaliacaoCabecalho } from "../view-models/cabecalho-view-model";

/** Props do QR de avaliação. */
type QrAvaliacaoProps = {
  /** Link validado e SVG do QR, gerados no servidor. */
  avaliacao: AvaliacaoCabecalho;
};

/**
 * Link com o QR Code: no celular o cliente toca; num cartaz ou outra tela, escaneia.
 * Abre em nova aba sem dar acesso à página de origem (noopener noreferrer).
 */
export function QrAvaliacao({ avaliacao }: QrAvaliacaoProps) {
  return (
    <a
      href={avaliacao.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-20 shrink-0 flex-col items-center gap-1 rounded-lg bg-white p-1.5 text-center text-black shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {/* O SVG vem da biblioteca qrcode a partir de um link já validado: só contém
          retângulos e caminhos, sem scripts. Fica oculto para leitores de tela. */}
      <span aria-hidden="true" className="block size-16 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: avaliacao.qrSvg }} />
      <span className="text-[10px] font-semibold leading-tight">
        Avalie-nos no Google<span className="sr-only"> (abre em nova aba)</span>
      </span>
    </a>
  );
}
