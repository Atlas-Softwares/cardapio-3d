"use client";

import { Camera, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { LIMITES_PRATO_FOTO, validarMedidasFoto, type MedidasPratoFoto } from "../models/prato-da-foto";
import type { CirculoNaFoto } from "../services/prato-da-foto";

/** Props do botão e da folha "Criar 3D com uma foto". */
type PropsFotoPara3D = {
  /** Classes do botão que abre a folha (as mesmas do envio de arquivo). */
  classeBotao: string;
  /** Editor ocupado (lendo ou conferindo um arquivo). */
  ocupado: boolean;
  /** Recebe o GLB gerado; devolve se o editor aceitou. */
  aoGerar: (arquivo: File) => Promise<boolean>;
  /** Nome do prato, para nomear o arquivo. */
  nomeProduto?: string;
};

const CIRCULO_INICIAL: CirculoNaFoto = { x: 0.5, y: 0.5, raio: 0.45 };
const limitar = (valor: number, min: number, max: number) => Math.min(max, Math.max(min, valor));
const numero = (texto: string) => Number(texto.trim().replace(",", "."));

/** Nome de arquivo seguro a partir do nome do prato. */
function nomeDoArquivo(nome?: string) {
  const base = (nome ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${base || "prato"}-da-foto`;
}

/**
 * Cria o modelo 3D do prato a partir de UMA foto tirada de cima, no próprio painel.
 * DECISÃO: fotogrametria completa não roda no navegador e as APIs são pagas; para pratos vistos de
 * cima na mesa (o uso do AR), a foto real no tampo de um prato com o diâmetro e a altura reais dá
 * um resultado convincente, em qualquer celular e sem app. Pratos muito altos (hambúrguer, bolo)
 * ganham volume pela "altura da comida", mas a lateral da comida não é fotografada.
 */
export function FotoPara3D({ classeBotao, ocupado, aoGerar, nomeProduto }: PropsFotoPara3D) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const imagem = useRef<HTMLImageElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const arrastando = useRef(false);
  const id = useId();
  const [foto, setFoto] = useState<{ url: string; largura: number; altura: number }>();
  const [circulo, setCirculo] = useState(CIRCULO_INICIAL);
  const [diametro, setDiametro] = useState("");
  const [alturaPrato, setAlturaPrato] = useState("2,5");
  const [alturaComida, setAlturaComida] = useState("0");
  const [erro, setErro] = useState<string>();
  const [gerando, setGerando] = useState(false);

  // Libera a foto da memória ao trocar ou sair.
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  /** Carrega a foto escolhida e volta o círculo ao centro. */
  function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) {
      setErro("Escolha uma foto (JPG, PNG ou HEIC convertido pelo celular).");
      return;
    }
    setErro(undefined);
    const url = URL.createObjectURL(arquivo);
    const teste = new Image();
    teste.onload = () => {
      setFoto({ url, largura: teste.naturalWidth, altura: teste.naturalHeight });
      setCirculo(CIRCULO_INICIAL);
    };
    teste.onerror = () => {
      URL.revokeObjectURL(url);
      setErro("Não foi possível abrir essa foto. Tire outra ou escolha um JPG.");
    };
    teste.src = url;
  }

  /** Move o centro do círculo para onde o dedo/mouse está. */
  function moverPara(evento: PointerEvent<HTMLDivElement>) {
    const caixa = area.current?.getBoundingClientRect();
    if (!caixa) return;
    setCirculo((atual) => ({
      ...atual,
      x: limitar((evento.clientX - caixa.left) / caixa.width, 0, 1),
      y: limitar((evento.clientY - caixa.top) / caixa.height, 0, 1),
    }));
  }

  async function gerar() {
    const medidas: MedidasPratoFoto = { diametroCm: numero(diametro), alturaPratoCm: numero(alturaPrato), alturaComidaCm: numero(alturaComida) };
    const problema = !foto ? "Tire ou escolha a foto do prato primeiro." : validarMedidasFoto(medidas);
    if (problema || !imagem.current) {
      setErro(problema ?? "A foto ainda está carregando. Tente de novo em um instante.");
      return;
    }
    setErro(undefined);
    setGerando(true);
    try {
      const { recortarFoto, montarGlbDoPrato } = await import("../services/prato-da-foto");
      const jpeg = await recortarFoto(imagem.current, circulo);
      const arquivo = await montarGlbDoPrato(medidas, jpeg, nomeDoArquivo(nomeProduto));
      if (await aoGerar(arquivo)) dialogo.current?.close();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível gerar o modelo 3D.");
    } finally {
      setGerando(false);
    }
  }

  // Círculo em % da foto exibida (a foto mantém a proporção, então o círculo continua redondo).
  const raioPx = foto ? circulo.raio * Math.min(foto.largura, foto.altura) : 0;
  const estiloCirculo = foto && {
    left: `${((circulo.x * foto.largura - raioPx) / foto.largura) * 100}%`,
    top: `${((circulo.y * foto.altura - raioPx) / foto.altura) * 100}%`,
    width: `${((2 * raioPx) / foto.largura) * 100}%`,
    height: `${((2 * raioPx) / foto.altura) * 100}%`,
  };
  const campo = "min-h-toque w-full rounded-controle border border-marca-borda-campo bg-marca-superficie px-3 text-base";
  const rotulo = "grid gap-1 text-sm font-semibold";

  return <>
    <button type="button" className={classeBotao} disabled={ocupado} onClick={() => dialogo.current?.showModal()}>
      <Camera aria-hidden="true" className="size-5 shrink-0" />Criar 3D com uma foto
    </button>
    <dialog ref={dialogo} aria-labelledby={`${id}-titulo`}
      className="movimento-dialogo m-auto max-h-[92dvh] w-[min(40rem,calc(100vw-1rem))] overflow-y-auto rounded-cartao bg-marca-superficie p-0 text-marca-texto shadow-flutuante backdrop:bg-black/70"
      onClick={(evento) => { if (evento.target === evento.currentTarget) dialogo.current?.close(); }}>
      <div className="grid gap-4 p-4 text-sm leading-relaxed sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={`${id}-titulo`} className="text-xl font-bold">Criar o 3D com uma foto do prato</h2>
          <button type="button" aria-label="Fechar" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-marca-superficie-2" onClick={() => dialogo.current?.close()}>
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <ol className="grid list-decimal gap-1 pl-5 text-marca-texto-suave">
          <li>Coloque o prato montado sobre a mesa, com luz clara e sem flash.</li>
          <li>Fotografe <strong className="text-marca-texto">bem de cima</strong>, com o prato inteiro na foto.</li>
          <li>Ajuste o círculo na borda do prato e informe as medidas reais.</li>
        </ol>

        {/* ESCOPO §4: uma foto não reconstrói a comida em 3D. Avisa antes de gerar. */}
        <p className="rounded-controle bg-status-info-fundo p-3 text-status-info-texto">
          <strong className="font-semibold">O resultado é uma aproximação:</strong> o formato do prato com a sua foto por cima,
          no tamanho que você informar. Para a escala e a aparência exatas, prefira escanear o prato ou o arquivo 3D do fornecedor.
        </p>

        <label className={`${classeBotao} justify-self-start`}>
          <Camera aria-hidden="true" className="size-5 shrink-0" />
          {foto ? "Trocar a foto" : "Tirar ou escolher a foto"}
          <input type="file" accept="image/*" capture="environment" className="sr-only"
            onChange={(evento) => { escolherFoto(evento.currentTarget.files?.[0]); evento.currentTarget.value = ""; }} />
        </label>

        {foto && estiloCirculo && (
          <div className="grid gap-3">
            <div ref={area} className="relative w-full touch-none overflow-hidden rounded-controle bg-black select-none"
              onPointerDown={(evento) => { arrastando.current = true; evento.currentTarget.setPointerCapture(evento.pointerId); moverPara(evento); }}
              onPointerMove={(evento) => { if (arrastando.current) moverPara(evento); }}
              onPointerUp={() => { arrastando.current = false; }}
              onPointerCancel={() => { arrastando.current = false; }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- foto local (blob:), sem otimização do Next. */}
              <img ref={imagem} src={foto.url} alt="Foto do prato escolhida" className="block h-auto w-full" draggable={false} />
              <div aria-hidden="true" className="pointer-events-none absolute rounded-full border-[3px] border-dashed border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" style={estiloCirculo} />
            </div>
            <p className="text-marca-texto-suave">Arraste na foto para centralizar o círculo no prato.</p>
            <label className={rotulo}>Tamanho do círculo
              <input type="range" min={0.1} max={0.5} step={0.005} value={circulo.raio}
                onChange={(evento) => setCirculo({ ...circulo, raio: Number(evento.currentTarget.value) })} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={rotulo}>Mover para os lados
                <input type="range" min={0} max={1} step={0.005} value={circulo.x}
                  onChange={(evento) => setCirculo({ ...circulo, x: Number(evento.currentTarget.value) })} />
              </label>
              <label className={rotulo}>Mover para cima ou para baixo
                <input type="range" min={0} max={1} step={0.005} value={circulo.y}
                  onChange={(evento) => setCirculo({ ...circulo, y: Number(evento.currentTarget.value) })} />
              </label>
            </div>
          </div>
        )}

        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="mb-2 font-semibold">Medidas reais (use uma régua)</legend>
          <label className={rotulo}>Diâmetro do prato (cm)
            <input className={campo} inputMode="decimal" value={diametro} placeholder="ex.: 28" onChange={(evento) => setDiametro(evento.currentTarget.value)} />
          </label>
          <label className={rotulo}>Altura do prato (cm)
            <input className={campo} inputMode="decimal" value={alturaPrato} onChange={(evento) => setAlturaPrato(evento.currentTarget.value)} />
          </label>
          <label className={rotulo}>Comida acima da borda (cm)
            <input className={campo} inputMode="decimal" value={alturaComida} onChange={(evento) => setAlturaComida(evento.currentTarget.value)} />
          </label>
        </fieldset>
        <p className="text-marca-texto-suave">
          Diâmetro de {LIMITES_PRATO_FOTO.diametro.min} a {LIMITES_PRATO_FOTO.diametro.max} cm. Deixe a comida em 0 para pratos rasos;
          use a altura da porção no centro (ex.: 4) para dar volume.
        </p>

        {erro && <p role="alert" className="rounded-controle bg-status-erro-fundo p-3 font-semibold text-status-erro-texto">{erro}</p>}
        <p role="status" className="sr-only">{gerando ? "Gerando o modelo 3D…" : ""}</p>

        <button type="button" className={`${classeBotao} justify-self-stretch`} disabled={gerando || ocupado} onClick={() => void gerar()}>
          <Sparkles aria-hidden="true" className="size-5 shrink-0" />
          {gerando ? "Gerando o modelo 3D…" : "Gerar modelo 3D"}
        </button>
      </div>
    </dialog>
  </>;
}
