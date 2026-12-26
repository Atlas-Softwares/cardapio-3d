"use client";

// Etapa 4 do produto, "Testar no celular" (Figma 11:249; docs/DESIGN.md, seção 7):
// os 3 passos, o QR da página pública, o aviso de HTTPS e a pergunta "O tamanho bateu
// com o prato real?". Só o "Sim, bateu" marca o produto como "Testado no celular".
import { Camera, Check, QrCode, Ruler, X, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useState } from "react";

import { classesPainel as css } from "@/features/admin/views/classes-painel";

import type { PropsTesteNoCelular } from "../models/editor-modelo-3d";
import { useTesteNoCelular } from "../view-models/use-teste-no-celular";
import { AvisoStatus } from "./aviso-status";
import { origemDoNavegador, situacaoEndereco } from "../models/endereco-teste";

/** Formato dos identificadores públicos do cardápio. */
const slugPublico = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Os 3 passos do teste físico. */
const PASSOS: { Icone: LucideIcon; titulo: string; texto: string }[] = [
  { Icone: QrCode, titulo: "Abra o prato no celular", texto: "Aponte a câmera do celular para o QR do produto." },
  { Icone: Camera, titulo: "Toque em “Ver na minha mesa”", texto: "Aponte para a mesa e coloque o prato virtual." },
  { Icone: Ruler, titulo: "Compare com o prato real", texto: "Ponha o prato de verdade ao lado. Eles devem ter o mesmo tamanho." },
];

/** Endereço sem o protocolo, como no Figma ("endereço-do-cardápio/demo/abacate"). */
function semProtocolo(url: string) {
  return url.replace(/^https?:\/\//, "");
}

/** Gera o QR da página pública do produto, só no navegador e só quando há endereço. */
function useQrDoProduto(caminho?: string) {
  const [qr, setQr] = useState<{ caminho: string; url: string; imagem?: string }>();
  useEffect(() => {
    if (!caminho) return;
    let ativo = true;
    const url = new URL(caminho, origemDoNavegador()).href;
    void import("qrcode").then(({ default: QRCode }) =>
      QRCode.toDataURL(url, { width: 180, margin: 4, errorCorrectionLevel: "M" }),
    ).then((imagem) => {
      if (ativo) setQr({ caminho, url, imagem });
    }).catch(() => {
      if (ativo) setQr({ caminho, url });
    });
    return () => { ativo = false; };
  }, [caminho]);
  return qr?.caminho === caminho ? qr : undefined;
}

/** Mostra o roteiro do teste físico, o QR e a pergunta final. */
export function TesteNoCelular(props: PropsTesteNoCelular) {
  const { restauranteSlug, produtoSlug, publicado } = props;
  const id = useId();
  const { motivo, resposta, responder } = useTesteNoCelular(props);
  const caminho = publicado && produtoSlug && slugPublico.test(restauranteSlug) && slugPublico.test(produtoSlug)
    ? `/${restauranteSlug}/${produtoSlug}`
    : undefined;
  const qr = useQrDoProduto(caminho);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <section aria-labelledby={`${id}-passos`} className={`${css.secao} grid gap-4 max-sm:p-4`}>
          <h3 id={`${id}-passos`} className="text-lg leading-6 font-semibold">Teste com um prato de verdade</h3>
          <p className="text-marca-texto-suave">Só o celular mostra se o prato aparece no tamanho certo na mesa. Leva 2 minutos.</p>
          <ol className="grid gap-4">
            {PASSOS.map(({ Icone, titulo, texto }, indice) => (
              <li key={titulo} className="flex items-start gap-3">
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-controle bg-marca-superficie-2">
                  <Icone className="size-5 shrink-0 text-marca-foco" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{indice + 1}. {titulo}</p>
                  <p className="text-sm text-marca-texto-suave">{texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby={`${id}-pergunta`} className={`${css.secao} grid gap-4 max-sm:p-4`}>
          <h3 id={`${id}-pergunta`} className="text-lg leading-6 font-semibold">O tamanho bateu com o prato real?</h3>
          <div className={css.acoes}>
            <button type="button" className={css.botao}
              aria-pressed={resposta === "sim"} disabled={Boolean(motivo)} onClick={() => responder(true)}>
              <Check aria-hidden="true" className="size-5 shrink-0" />Sim, bateu
            </button>
            <button type="button" className={css.secundario} aria-pressed={resposta === "nao"}
              disabled={Boolean(motivo)} onClick={() => responder(false)}>
              <X aria-hidden="true" className="size-5 shrink-0" />Não, ficou diferente
            </button>
          </div>
          <div role="status">
            {motivo ? <p className={css.mensagem}>{motivo}</p>
              : resposta === "sim" ? (
                <AvisoStatus tom="sucesso" titulo="Testado no celular">
                  Toque em “Salvar produto” para guardar o resultado.
                </AvisoStatus>
              ) : resposta === "nao" ? (
                <AvisoStatus tom="atencao" titulo="Ficou diferente">
                  O “Ver na minha mesa” foi desligado e o prato continua no cardápio com a foto. Anote quanto
                  ficou diferente (ex.: “ficou maior”), peça um arquivo corrigido e salve o produto.
                </AvisoStatus>
              ) : (
                <p className={css.mensagem}>
                  Se ficou diferente, anote quanto (ex.: “ficou maior”) e peça um arquivo corrigido. O prato continua no cardápio com a foto.
                </p>
              )}
          </div>
        </section>
      </div>

      <section aria-labelledby={`${id}-qr`} className={`${css.secao} grid grid-cols-1 justify-items-center gap-4 text-center max-sm:p-4`}>
        <h3 id={`${id}-qr`} className="justify-self-start text-lg leading-6 font-semibold">Abra no celular</h3>
        {qr && situacaoEndereco(qr.url) === "local" ? (
          <AvisoStatus tom="atencao" titulo="Este endereço só abre neste computador">
            O painel está aberto em {semProtocolo(qr.url).split("/")[0]}, que o celular não alcança. Para testar,
            entre no painel pelo celular no endereço publicado do cardápio (com https://) e abra este produto.
          </AvisoStatus>
        ) : qr ? (
          <>
            {qr.imagem ? (
              <Image src={qr.imagem} alt="QR Code da página pública do produto" width={180} height={180} unoptimized
                className="rounded-controle border border-marca-borda bg-white" />
            ) : <p role="status" className={css.mensagem}>QR Code indisponível. Abra o link do produto.</p>}
            <p className="text-sm wrap-anywhere text-marca-texto-suave">{semProtocolo(qr.url)}</p>
            <a href={qr.url} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-toque items-center font-semibold underline decoration-marca-foco underline-offset-4">
              Abrir página pública do produto<span className="sr-only"> (abre em nova aba)</span>
            </a>
          </>
        ) : (
          <p className={`${css.mensagem} grid min-h-45 place-items-center`}>
            {caminho ? "Gerando QR Code do produto…"
              : publicado ? "O QR Code aparece quando o produto tiver um endereço público."
                : "Salve o produto para gerar o QR Code."}
          </p>
        )}
        <div className="w-full text-left">
          {qr && situacaoEndereco(qr.url) === "sem-https" ? (
            <AvisoStatus tom="atencao" titulo="Este endereço não tem HTTPS">
              O celular abre a página e gira o 3D, mas a câmera do “Ver na minha mesa” não abre sem https://.
              Use o endereço publicado do cardápio para o teste completo.
            </AvisoStatus>
          ) : (
            <AvisoStatus tom="info" titulo="Precisa de HTTPS">
              A câmera só abre em endereço seguro (https://). No computador não dá para testar.
            </AvisoStatus>
          )}
        </div>
      </section>
    </div>
  );
}
