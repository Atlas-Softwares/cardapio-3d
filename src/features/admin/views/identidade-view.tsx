"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useDeferredValue, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { validarLinkAvaliacao } from "@/features/cardapio/models/avaliacao";
import { normalizarCor, TEMA_PADRAO, variaveisDoTema, type TemaRestaurante } from "@/features/cardapio/models/restaurante";
import { contrasteDoTema } from "../view-models/apresentacao";
import { usePainel } from "../view-models/painel-store";
import css from "./painel.module.css";

const cores: Record<keyof TemaRestaurante, string> = {
  primaria: "Primária", secundaria: "Secundária", fundo: "Fundo", texto: "Texto",
};

/** Gera a prévia local do QR a partir de um link de avaliação já validado. */
function MatrizQr({ link }: { /** Link HTTPS do Google. */ link: string }) {
  const qr = useMemo(() => {
    try {
      const { modules } = QRCode.create(link, { errorCorrectionLevel: "M" });
      const trechos = Array.from(modules.data, (ativo, i) => ativo
        ? `M${i % modules.size},${Math.floor(i / modules.size)}h1v1h-1z` : "").join("");
      return { trechos, size: modules.size };
    } catch {
      return null;
    }
  }, [link]);
  if (!qr) return <p role="alert">Link longo demais para gerar o QR Code.</p>;
  return <a href={link} aria-label="Abrir link de avaliação no Google" target="_blank" rel="noreferrer">
    <svg className={css.qr} role="img" aria-label="QR Code de avaliação" shapeRendering="crispEdges"
      viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`}>
      <rect x="-4" y="-4" width={qr.size + 8} height={qr.size + 8} fill="white" />
      <path d={qr.trechos} fill="black" />
    </svg>
  </a>;
}

/** Edita identidade, cores e link de avaliação com prévia instantânea do tema. */
export function IdentidadeView() {
  const { dados, editar, carregarImagem } = usePainel();
  const [rascunho, setRascunho] = useState(dados.restaurante);
  const [resultado, setResultado] = useState<{ erro?: string }>();
  const linkDigitado = rascunho.avaliacaoGoogleUrl ?? "";
  const link = validarLinkAvaliacao(linkDigitado);
  const linkQr = useDeferredValue(link);
  const contraste = contrasteDoTema(rascunho.tema);

  /** Confere e salva a identidade no store local. */
  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setResultado({ erro: editar({ tipo: "identidade", valor: rascunho }) });
  }

  return <div className={css.grid}>
    <section className={css.section} aria-labelledby="identidade-titulo">
      <h2 id="identidade-titulo">Identidade</h2>
      <form className={css.fields} onSubmit={salvar}>
        <label>Nome do restaurante
          <input required maxLength={100} value={rascunho.nome}
            onChange={(evento) => setRascunho({ ...rascunho, nome: evento.target.value })} />
        </label>
        <label>Logo
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(evento) => {
            const arquivo = evento.target.files?.[0];
            if (arquivo) setRascunho({ ...rascunho, logo: carregarImagem(arquivo) });
          }} />
        </label>
        <fieldset>
          <legend>Cores do tema</legend>
          <div className={css.colors}>{(Object.keys(cores) as (keyof TemaRestaurante)[]).map((cor) =>
            <label key={cor}>{cores[cor]}<input type="color" value={normalizarCor(rascunho.tema[cor], TEMA_PADRAO[cor])}
              onChange={(evento) => setRascunho({ ...rascunho, tema: { ...rascunho.tema, [cor]: evento.target.value } })} /></label>
          )}</div>
        </fieldset>
        <label>Link de avaliação do Google
          <input type="url" maxLength={1000} value={linkDigitado}
            aria-invalid={Boolean(linkDigitado && !link)} aria-describedby="link-google-ajuda"
            onChange={(evento) => setRascunho({ ...rascunho, avaliacaoGoogleUrl: evento.target.value })} />
        </label>
        <p id="link-google-ajuda" className={linkDigitado && !link ? css.error : css.message}>
          {linkDigitado && !link ? "Use um endereço HTTPS do Google." : "O link é opcional."}
        </p>
        <button className={css.button}>Salvar identidade</button>
        {resultado && (resultado.erro
          ? <p role="alert" className={css.error}>{resultado.erro}</p>
          : <p role="status">Identidade salva neste painel.</p>)}
      </form>
    </section>
    <section className={css.section} aria-labelledby="previa-titulo">
      <h2 id="previa-titulo">Prévia do cardápio</h2>
      <div className={css.preview} style={variaveisDoTema(rascunho.tema) as CSSProperties}>
        <div className={css.previewHead}>
          {rascunho.logo && <Image className={css.thumbnail} unoptimized src={rascunho.logo} alt="Logo na prévia" width={46} height={46} />}
          <b>{rascunho.nome || "Nome do restaurante"}</b>
        </div>
        <div className={css.previewBody}><strong>Cardápio</strong><p>Conheça os pratos da casa.</p></div>
      </div>
      {contraste < 4.5 && <p role="status" className={css.error}>Contraste baixo entre texto e fundo. Use pelo menos 4,5:1.</p>}
      {link && link === linkQr && <MatrizQr link={link} />}
    </section>
  </div>;
}
