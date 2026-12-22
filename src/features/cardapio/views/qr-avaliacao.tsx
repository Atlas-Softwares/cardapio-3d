"use client";

// QR Code de avaliação no Google (canto superior direito do cardápio). O botão do
// cabeçalho abre um diálogo com o QR grande, um texto curto e o link direto.
import { ExternalLink, Star } from "lucide-react";
import { useId } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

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
  const { aberto, conteudoSolicitado, dialogoRef, gatilhoRef, abrir, fechar, aoClicarNoDialogo, aoCancelar, aoTeclar } = useDialogoAvaliacao();
  // Ids únicos para ligar título e descrição ao diálogo (aria-labelledby/describedby).
  const titulo = useId();
  const descricao = useId();
  const { t } = useIdioma();

  return (
    <>
      <button
        ref={gatilhoRef}
        type="button"
        onClick={abrir}
        // Nome igual ao texto visível; as duas linhas em coluna não ganham espaço entre si
        // no cálculo do nome acessível ("Avalieno Google").
        aria-label={`${t.avaliacao.linha1} ${t.avaliacao.linha2}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="movimento-pressionar flex min-h-toque shrink-0 cursor-pointer items-center gap-2 rounded-controle p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      >
        {/* Rótulo em duas linhas ao lado do QR (Figma: "★ Avalie / no Google"), para
            caber no cabeçalho de 64 px. A estrela é decorativa. */}
        <span className="flex flex-col items-end text-xs leading-4 font-semibold tracking-[0.2px] whitespace-nowrap">
          <span className="flex items-center gap-0.5">
            <Star aria-hidden="true" className="size-3 fill-avaliacao-estrela text-avaliacao-estrela" />
            {t.avaliacao.linha1}
          </span>
          <span>{t.avaliacao.linha2}</span>
        </span>
        {/* O SVG vem da biblioteca qrcode a partir de um link já validado: só contém
            retângulos e caminhos, sem scripts. Oculto para leitores de tela (o texto
            do botão já diz o que é). Fundo branco fixo para a câmera ler em qualquer tema. */}
        <span
          aria-hidden="true"
          className="block size-12 rounded-[6px] bg-white p-1 [&>svg]:size-full"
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
        className="movimento-dialogo m-auto w-[calc(100%-2rem)] max-w-sm rounded-folha bg-marca-superficie p-0 text-marca-texto shadow-flutuante outline-none backdrop:bg-black/60"
      >
        {conteudoSolicitado && <div className="flex flex-col items-center gap-4 p-6 text-center">
          <h2 id={titulo} className="text-lg leading-6 font-semibold">
            {t.avaliacao.titulo}
          </h2>
          {/* QR grande (240 px) com margem de silêncio branca, para escanear de outro celular. */}
          <div
            role="img"
            aria-label={t.avaliacao.qr}
            className="size-68 rounded-cartao bg-white p-4 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: avaliacao.qrSvg }}
          />
          <p id={descricao} className="text-base leading-6 text-marca-texto-suave">
            {t.avaliacao.instrucao}
          </p>
          <div className="flex w-full flex-col gap-2">
            <a
              href={avaliacao.url}
              target="_blank"
              rel="noopener noreferrer"
              className="movimento-pressionar inline-flex min-h-toque-principal w-full items-center justify-center gap-2 rounded-full bg-marca-primaria px-5 font-semibold text-marca-sobre-primaria focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
            >
              {t.avaliacao.abrir}
              <ExternalLink aria-hidden="true" className="size-5" />
              <span className="sr-only">{t.avaliacao.novaAba}</span>
            </a>
            <button
              type="button"
              onClick={fechar}
              className="movimento-pressionar inline-flex min-h-toque w-full cursor-pointer items-center justify-center rounded-full border border-marca-borda-campo px-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
            >
              {t.avaliacao.fechar}
            </button>
          </div>
        </div>}
      </dialog>
    </>
  );
}
