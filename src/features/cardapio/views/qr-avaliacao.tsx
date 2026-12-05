"use client";

// QR Code de avaliação no Google (canto superior direito do cardápio). O botão do
// cabeçalho abre um diálogo com o QR grande, um texto curto e o link direto.
import { ExternalLink } from "lucide-react";
import { useId } from "react";

import type { AvaliacaoCabecalho } from "../view-models/cabecalho-view-model";
import { useDialogoAvaliacao } from "../view-models/use-dialogo-avaliacao";

/** Props do QR de avaliação. */
type QrAvaliacaoProps = {
  /** Link validado e SVG do QR, gerados no servidor. */
  avaliacao: AvaliacaoCabecalho;
};

/**
 * Botão do cabeçalho + diálogo do QR ampliado.
 * No celular o cliente toca em "Abrir avaliação no Google"; com o QR grande, outra
 * pessoa da mesa pode escanear com o próprio celular. O link abre em nova aba sem
 * dar acesso à página de origem (noopener noreferrer).
 */
export function QrAvaliacao({ avaliacao }: QrAvaliacaoProps) {
  const { aberto, dialogoRef, gatilhoRef, abrir, fechar, aoClicarNoDialogo, aoCancelar, aoTeclar } = useDialogoAvaliacao();
  // Ids únicos para ligar título e descrição ao diálogo (aria-labelledby/describedby).
  const titulo = useId();
  const descricao = useId();

  return (
    <>
      <button
        ref={gatilhoRef}
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="flex min-h-toque shrink-0 cursor-pointer items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      >
        {/* Texto em duas linhas ao lado do QR, para caber no cabeçalho compacto (72 px). */}
        <span className="w-16 text-right text-[11px] leading-tight font-semibold">Avalie-nos no Google</span>
        {/* O SVG vem da biblioteca qrcode a partir de um link já validado: só contém
            retângulos e caminhos, sem scripts. Oculto para leitores de tela (o texto
            do botão já diz o que é). Fundo branco fixo para a câmera ler em qualquer tema. */}
        <span
          aria-hidden="true"
          className="block size-14 rounded-md bg-white p-1 shadow-sm [&>svg]:size-full"
          dangerouslySetInnerHTML={{ __html: avaliacao.qrSvg }}
        />
      </button>

      {/* Fica no top layer ao abrir (showModal), por cima do cabeçalho fixo. O quadro
          interno ocupa o diálogo inteiro: um toque no fundo escurecido cai no <dialog>. */}
      <dialog
        ref={dialogoRef}
        aria-labelledby={titulo}
        aria-describedby={descricao}
        tabIndex={-1}
        onClick={aoClicarNoDialogo}
        onCancel={aoCancelar}
        onKeyDown={aoTeclar}
        onClose={fechar}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-folha bg-marca-superficie p-0 text-marca-texto shadow-flutuante outline-none backdrop:bg-black/60"
      >
        <div className="flex flex-col items-center gap-4 p-6 text-center">
          <h2 id={titulo} className="text-lg leading-6 font-semibold">
            Avalie a gente no Google
          </h2>
          {/* QR grande (240 px) com margem de silêncio branca, para escanear de outro celular. */}
          <div
            role="img"
            aria-label="QR Code da página de avaliação no Google"
            className="size-68 rounded-cartao bg-white p-4 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: avaliacao.qrSvg }}
          />
          <p id={descricao} className="text-base leading-6 text-marca-texto-suave">
            Aponte a câmera de outro celular para o código, ou toque no botão para abrir a página de avaliação.
          </p>
          <div className="flex w-full flex-col gap-2">
            <a
              href={avaliacao.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-toque-principal w-full items-center justify-center gap-2 rounded-full bg-marca-primaria px-5 font-semibold text-marca-sobre-primaria focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
            >
              Abrir avaliação no Google
              <ExternalLink aria-hidden="true" className="size-5" />
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
            <button
              type="button"
              onClick={fechar}
              className="inline-flex min-h-toque w-full cursor-pointer items-center justify-center rounded-full border border-marca-borda-campo px-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
            >
              Fechar
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
