"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useDeferredValue, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { validarLinkAvaliacao } from "@/features/cardapio/models/avaliacao";
import { normalizarCor, TEMA_PADRAO, variaveisDoTema, type TemaRestaurante } from "@/features/cardapio/models/restaurante";
import { HorarioCampos } from "@/features/horario/views/horario-campos";
import { IDIOMAS_EXTRAS, IDIOMAS_LIGADOS, NOMES_IDIOMA_PAINEL, type IdiomaExtra } from "@/features/idiomas/models/idiomas";
import { contrasteDoTema } from "../view-models/apresentacao";
import { usePainel } from "../view-models/painel-store";
import { classesPainel } from "./classes-painel";

/** Rótulos das cores editáveis da marca. */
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
  return <a href={link} aria-label="Abrir link de avaliação no Google (abre em nova aba)" target="_blank" rel="noreferrer"
    className="mt-3 inline-flex min-h-toque min-w-11 rounded-sm">
    <svg className="block w-full max-w-36" role="img" aria-label="QR Code de avaliação" shapeRendering="crispEdges"
      viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`}>
      <rect x="-4" y="-4" width={qr.size + 8} height={qr.size + 8} fill="white" />
      <path d={qr.trechos} fill="black" />
    </svg>
  </a>;
}

/** Edita identidade, cores e link de avaliação com prévia instantânea do tema. */
export function IdentidadeView() {
  const { dados, editar, carregarImagem, salvando } = usePainel();
  const [rascunho, setRascunho] = useState(dados.restaurante);
  const [logo, setLogo] = useState<File>();
  const [resultado, setResultado] = useState<{ erro?: string }>();
  const linkDigitado = rascunho.avaliacaoGoogleUrl ?? "";
  const link = validarLinkAvaliacao(linkDigitado);
  const linkQr = useDeferredValue(link);
  const contraste = contrasteDoTema(rascunho.tema);
  const erroNome = resultado?.erro?.startsWith("Informe um nome");
  const erroLink = resultado?.erro?.startsWith("Informe um link HTTPS");
  const idiomas = rascunho.idiomas ?? [];

  /** Liga ou desliga um idioma extra, mantendo a ordem fixa (inglês, espanhol). */
  function alternarIdioma(idioma: IdiomaExtra, ligado: boolean) {
    const proximos = ligado ? [...idiomas, idioma] : idiomas.filter((atual) => atual !== idioma);
    setRascunho({ ...rascunho, idiomas: IDIOMAS_EXTRAS.filter((opcao) => proximos.includes(opcao)) });
  }

  /** Confere e salva a identidade no store local. */
  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const erro = await editar({ tipo: "identidade", valor: rascunho, logo });
    setResultado({ erro });
  }

  return <div className={classesPainel.colunas}>
    <section className={classesPainel.secao} aria-labelledby="identidade-titulo">
      <h2 className={classesPainel.subtitulo} id="identidade-titulo">Aparência do cardápio</h2>
      <form className={classesPainel.formulario} onSubmit={salvar}>
        <label className={classesPainel.rotulo}>Nome do restaurante
          <input className={classesPainel.campo} required maxLength={100} value={rascunho.nome}
            aria-invalid={erroNome || undefined} aria-describedby={erroNome ? "identidade-erro" : undefined}
            onChange={(evento) => setRascunho({ ...rascunho, nome: evento.target.value })} />
        </label>
        <label className={classesPainel.rotulo}>Logo
          <input className={classesPainel.arquivo} type="file" accept="image/png,image/jpeg,image/webp" onChange={(evento) => {
            const arquivo = evento.target.files?.[0];
            if (arquivo) {
              setLogo(arquivo);
              setRascunho({ ...rascunho, logo: carregarImagem(arquivo) });
            }
          }} />
        </label>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Cores do tema</legend>
          <div className="mt-1 grid grid-cols-2 gap-3 min-[38rem]:grid-cols-4">{(Object.keys(cores) as (keyof TemaRestaurante)[]).map((cor) =>
            <label className={classesPainel.rotulo} key={cor}>{cores[cor]}<input className={`${classesPainel.campo} cursor-pointer p-1!`} type="color" value={normalizarCor(rascunho.tema[cor], TEMA_PADRAO[cor])}
              onChange={(evento) => setRascunho({ ...rascunho, tema: { ...rascunho.tema, [cor]: evento.target.value } })} /></label>
          )}</div>
        </fieldset>
        <label className={classesPainel.rotulo}>Link de avaliação do Google
          <input className={classesPainel.campo} type="url" maxLength={1000} value={linkDigitado}
            aria-invalid={Boolean((linkDigitado && !link) || erroLink)}
            aria-describedby={erroLink ? "link-google-ajuda identidade-erro" : "link-google-ajuda"}
            onChange={(evento) => {
              if (erroLink) setResultado(undefined);
              setRascunho({ ...rascunho, avaliacaoGoogleUrl: evento.target.value });
            }} />
        </label>
        <p id="link-google-ajuda" className={linkDigitado && !link ? classesPainel.erro : classesPainel.mensagem}>
          {linkDigitado && !link ? "Use um endereço HTTPS do Google." : "O link é opcional."}
        </p>
        {/* MVP só em português: a escolha de idiomas fica escondida (o valor salvo não muda). */}
        {IDIOMAS_LIGADOS && <fieldset aria-describedby="idiomas-ajuda">
          <legend className="mb-1 text-sm font-medium">Idiomas do cardápio</legend>
          <div className="flex flex-wrap gap-x-5">{IDIOMAS_EXTRAS.map((idioma) =>
            <label key={idioma} className="flex min-h-toque cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-5 accent-marca-primaria" checked={idiomas.includes(idioma)}
                onChange={(evento) => alternarIdioma(idioma, evento.target.checked)} />
              {NOMES_IDIOMA_PAINEL[idioma]}
            </label>)}</div>
          <p id="idiomas-ajuda" className={classesPainel.mensagem}>
            O português aparece sempre. Traduza nomes e descrições em Produtos e Categorias; o que ficar sem
            tradução aparece em português. Para o cardápio abrir já num idioma, use o link com ?lang=en ou ?lang=es.
          </p>
        </fieldset>}
        <HorarioCampos valor={rascunho.horarios} onChange={(horarios) => setRascunho({ ...rascunho, horarios })} />
        <button className={classesPainel.botao} disabled={salvando}>Salvar aparência</button>
        <p id="identidade-erro" role="alert" className={resultado?.erro ? classesPainel.erro : "sr-only"}>{resultado?.erro}</p>
        <p role="status" className={resultado && !resultado.erro ? classesPainel.mensagem : "sr-only"}>
          {resultado && !resultado.erro ? "Aparência salva." : ""}
        </p>
      </form>
    </section>
    <section className={classesPainel.secao} aria-labelledby="previa-titulo">
      <h2 className={classesPainel.subtitulo} id="previa-titulo">Prévia do cardápio</h2>
      <div className="overflow-hidden rounded-controle border border-marca-borda bg-marca-fundo text-marca-texto" style={variaveisDoTema(rascunho.tema) as CSSProperties}>
        <div className="flex items-center gap-3 p-4 wrap-anywhere bg-marca-primaria text-(--marca-sobre-primaria)">
          {rascunho.logo && <Image className={classesPainel.miniatura} unoptimized src={rascunho.logo} alt="Logo na prévia" width={46} height={46} />}
          <b>{rascunho.nome || "Nome do restaurante"}</b>
        </div>
        <div className="p-4">
          <strong className="mb-1 inline-block bg-marca-secundaria px-2 py-1 text-(--marca-sobre-secundaria)">Cardápio</strong>
          <p>Conheça os pratos da casa.</p>
        </div>
      </div>
      {contraste < 4.5 && <p role="status" className={classesPainel.erro}>Contraste baixo entre texto e fundo. Use pelo menos 4,5:1.</p>}
      {link && link === linkQr && <MatrizQr link={link} />}
    </section>
  </div>;
}
