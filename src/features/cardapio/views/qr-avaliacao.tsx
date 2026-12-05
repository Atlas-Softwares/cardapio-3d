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
      className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
    >
      {/* Texto em duas linhas ao lado do QR, para caber no cabeçalho compacto (72 px). */}
      <span className="w-16 text-right text-[11px] font-semibold leading-tight">
        Avalie-nos no Google<span className="sr-only"> (abre em nova aba)</span>
      </span>
      {/* O SVG vem da biblioteca qrcode a partir de um link já validado: só contém
          retângulos e caminhos, sem scripts. Fica oculto para leitores de tela.
          Fundo branco fixo para a câmera conseguir ler em qualquer tema. */}
      <span
        aria-hidden="true"
        className="block size-14 rounded-md bg-white p-1 shadow-sm [&>svg]:size-full"
        dangerouslySetInnerHTML={{ __html: avaliacao.qrSvg }}
      />
    </a>
  );
}
