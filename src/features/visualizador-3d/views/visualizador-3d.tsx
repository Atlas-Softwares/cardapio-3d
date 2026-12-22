"use client";

// Visualizador 3D + AR (docs/DESIGN.md, seção 6, telas 2 a 7): capa com "Girar em 3D",
// progresso dentro do palco, dica de gesto, "Ver na minha mesa" com a folha
// "Como funciona" na primeira vez e avisos quando o AR não abre ou o 3D não carrega.
import { Camera, Hand, RefreshCw, Rotate3d } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useId, useRef } from "react";

import { CapaEmTransicao } from "@/features/cardapio/views/transicoes-cardapio";
import type { ProdutoDoEvento } from "@/features/estatisticas/models/evento";
import { registrarAcaoProduto, useEventoProduto } from "@/features/estatisticas/view-models/use-eventos-produto";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import type { Modelo3D } from "@/shared/types/modelo-3d";

import { atributosAr, podeOferecerAr } from "../models/atributos-ar";
import { ATRIBUTOS_PALCO, GIRO_AUTOMATICO } from "../models/palco";
import { useMenosMovimento } from "../view-models/use-menos-movimento";
import { situacaoVerNaMesa } from "../models/como-funciona-ar";
import { useDicaGesto } from "../view-models/use-dica-gesto";
import { useAnteciparGlb } from "../view-models/use-antecipar-glb";
import { useAoReconectar } from "../view-models/use-ao-reconectar";
import { useVerNaMesa } from "../view-models/use-ver-na-mesa";
import { useVisualizador3D } from "../view-models/use-visualizador-3d";
import { AvisoVisualizador } from "./aviso-visualizador";
/** A explicação de AR entra no bundle do usuário só quando pedida. */
const FolhaComoFunciona = dynamic(() => import("./folha-como-funciona").then((modulo) => modulo.FolhaComoFunciona), { ssr: false });

/** Dados necessários para exibir um prato no visualizador. */
type PropsVisualizador3D = {
  /** Arquivos, dimensões e configuração do modelo. */
  modelo: Modelo3D;
  /** Nome do prato usado também na descrição acessível. */
  nome: string;
  /** Texto alternativo da capa; sem ele, o nome do prato. */
  descricaoCapa?: string;
  /**
   * Na página do produto, "Ver na minha mesa" fica numa barra fixa na base da tela
   * (sempre ao alcance do polegar). Em listas com vários modelos (/prova-ar) ou na
   * prévia do painel, o botão fica logo abaixo do palco.
   */
  barraFixa?: boolean;
  /** A capa é a imagem principal da página (LCP): carrega já, com prioridade alta. */
  capaPrioritaria?: boolean;
  /** Legenda logo abaixo do palco (ex.: "Imagem ilustrativa"). */
  legendaCapa?: string;
  /** Inclui o palco na transição compartilhada com a miniatura do cardápio. */
  animarCapa?: boolean;
  /** Identidade pública, omitida em prévias e na demonstração avulsa. */
  contextoEvento?: ProdutoDoEvento;
};

/** Botão principal (52 px, largura total, cor da marca). */
const classePrincipal =
  "movimento-pressionar inline-flex min-h-toque-principal w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-marca-primaria px-5 font-semibold text-marca-sobre-primaria focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco disabled:cursor-wait disabled:opacity-70";

/** Botão secundário (contorno com contraste ≥ 3:1). */
const classeSecundario =
  "movimento-pressionar inline-flex min-h-toque-principal w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-marca-borda-campo bg-marca-superficie px-5 font-semibold text-marca-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco";

/** Pílula sobre o palco ("Girar em 3D", progresso, dica). */
const classePilula =
  "absolute top-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full whitespace-nowrap bg-marca-superficie/95 px-4 text-marca-texto shadow-cartao";

/** Exibe a capa e reinicia o visualizador quando os arquivos ou a permissão mudam. */
export function Visualizador3D(props: PropsVisualizador3D) {
  const { modelo } = props;
  const arPermitido = podeOferecerAr(modelo);
  return <Visualizador key={JSON.stringify([modelo.glbUrl, modelo.usdzUrl, arPermitido])} {...props} />;
}

/** Renderiza o palco, os controles e os avisos de uma sessão de visualização. */
function Visualizador({
  modelo,
  nome,
  descricaoCapa,
  barraFixa = false,
  capaPrioritaria = false,
  legendaCapa,
  animarCapa = false,
  contextoEvento,
}: PropsVisualizador3D) {
  // Fora do cardápio público (painel, /prova-ar) o contexto fica em português.
  const { t } = useIdioma();
  const arPermitido = podeOferecerAr(modelo);
  const { elementoRef, tentativa, carga, percentual, ar, motivoFalha, carregar, abrirAr } = useVisualizador3D(
    modelo.glbUrl,
    arPermitido,
  );
  const situacao = situacaoVerNaMesa(arPermitido, carga, ar);
  // O prato gira devagar até o primeiro toque, convidando a explorar; nunca com menos movimento.
  const menosMovimento = useMenosMovimento();
  // Palco do 3D: recebe o foco quando o botão tocado some ("Girar em 3D", "Tentar de
  // novo" ou a folha que fecha sem o "Ver na minha mesa"), para o foco não cair no <body>.
  const palcoRef = useRef<HTMLDivElement>(null);
  // Liga o aviso de AR ao palco (aria-describedby), para ser lido quando o foco chega lá.
  const idAvisoAr = useId();
  const { gatilhoRef, aoTocarVerNaMesa, folhaRef, folhaSolicitada, aoAbrirCamera, fecharFolha, aoClicarNaFolha, aoCancelarFolha, aoTeclarNaFolha } =
    useVerNaMesa({
    situacao,
    naCapa: carga === "capa",
    carregado: carga === "pronto",
    carregar,
    abrirAr,
    palcoRef,
  });

  /** Começa (ou refaz) a carga do 3D e leva o foco ao palco, já que o botão tocado some. */
  function carregarComFoco() {
    carregar();
    palcoRef.current?.focus();
  }

  // "Tentar de novo": se a internet voltar sozinha, o foco só vai ao palco se estava nele.
  const tentarRef = useRef<HTMLButtonElement>(null);
  /** Refaz a carga quando a conexão volta, sem tirar o foco de onde o cliente está. */
  function recarregarAoReconectar() {
    const focoNoBotao = tentarRef.current !== null && document.activeElement === tentarRef.current;
    carregar();
    if (focoNoBotao) palcoRef.current?.focus();
  }
  useAoReconectar(carga === "erro" && motivoFalha === "sem-internet", recarregarAoReconectar);
  const dica = useDicaGesto(carga === "pronto");
  const anteciparGlb = useAnteciparGlb(barraFixa && carga === "capa" ? modelo.glbUrl : undefined);
  const temGlb = modelo.glbUrl.trim() !== "";
  const montaVisualizador = carga === "carregando" || carga === "pronto";
  const avisoAr = carga === "pronto" && arPermitido && (ar === "ar-indisponivel" || ar === "ar-falhou");
  useEventoProduto(contextoEvento, avisoAr ? ar : undefined);

  const botaoVerNaMesa = situacao !== "oculto" && (
    <div className="flex flex-col items-center gap-2">
      <button
        ref={gatilhoRef}
        type="button"
        onClick={() => {
          registrarAcaoProduto(contextoEvento, "abrir-ar");
          aoTocarVerNaMesa();
        }}
        disabled={situacao === "preparando"}
        aria-haspopup="dialog"
        className={`${classePrincipal} ${situacao === "preparando" ? "" : "brilho-cta"}`}
      >
        <Camera aria-hidden="true" className="size-5" />
        {situacao === "preparando" ? t.visualizador.preparando : t.visualizador.verNaMesa}
      </button>
      <p className="text-center text-sm text-marca-texto-suave">{t.visualizador.abreCamera}</p>
    </div>
  );

  // O toque dispensa a dica. O palco é focável só por código, quando o botão some.
  const palco = (
      <div
        ref={palcoRef}
        role="group"
        aria-label={t.visualizador.palco(nome)}
        aria-describedby={avisoAr ? idAvisoAr : undefined}
        tabIndex={-1}
        className="relative aspect-[4/3] overflow-hidden rounded-cartao bg-marca-superficie-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
        onPointerDown={dica.visivel ? dica.dispensar : undefined}
      >
        {montaVisualizador && (
          <model-viewer
            key={tentativa}
            ref={elementoRef}
            alt={t.visualizador.modeloDe(nome)}
            poster={modelo.posterUrl}
            loading="eager"
            reveal="auto"
            camera-controls
            touch-action="pan-y"
            {...ATRIBUTOS_PALCO}
            {...(menosMovimento ? {} : GIRO_AUTOMATICO)}
            ar={arPermitido}
            {...(arPermitido ? atributosAr(modelo) : {})}
            className="block h-full w-full"
          >
            {/* Esconde a barra e o botão de AR padrão: os nossos ficam fora do palco. */}
            <span slot="progress-bar" hidden />
            <span slot="ar-button" hidden />
          </model-viewer>
        )}
        {modelo.posterUrl && carga !== "pronto" && (
          <Image
            src={modelo.posterUrl}
            alt={montaVisualizador ? "" : (descricaoCapa ?? nome)}
            fill
            unoptimized
            {...(capaPrioritaria ? ({ loading: "eager", fetchPriority: "high" } as const) : {})}
            className="pointer-events-none object-contain"
          />
        )}
        {carga === "capa" && temGlb && (
          <button
            type="button"
            onClick={() => {
              registrarAcaoProduto(contextoEvento, "abrir-3d");
              carregarComFoco();
            }}
            {...anteciparGlb}
            className={`${classePilula} movimento-pressionar min-h-toque cursor-pointer border border-marca-borda-campo font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco`}
          >
            <Rotate3d aria-hidden="true" className="size-5" />
            {t.visualizador.girar}
          </button>
        )}
        {carga === "carregando" && (
          <div className={`${classePilula} min-h-10 text-sm font-medium`}>
            <progress aria-label={t.visualizador.preparando3d} max={100} value={percentual} className="sr-only" />
            <span aria-hidden="true">{t.visualizador.preparandoPercentual(percentual)}</span>
          </div>
        )}
        {dica.visivel && (
          <p className={`${classePilula} pointer-events-none min-h-10 text-sm`}>
            <Hand aria-hidden="true" className="size-4" />
            {t.visualizador.dicaGesto}
          </p>
        )}
      </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {animarCapa ? <CapaEmTransicao>{palco}</CapaEmTransicao> : palco}
      {legendaCapa && <p className="-mt-2 text-xs text-marca-texto-suave">{legendaCapa}</p>}

      {carga === "erro" && (
        <>
          <AvisoVisualizador
            tipo="erro"
            titulo={motivoFalha === "sem-internet" ? t.visualizador.semInternetTitulo : t.visualizador.erroTitulo}
            texto={
              motivoFalha === "sem-internet"
                ? t.visualizador.semInternetTexto
                : motivoFalha === "lento"
                  ? t.visualizador.erroLentoTexto
                  : t.visualizador.erroTexto
            }
          />
          <button ref={tentarRef} type="button" onClick={carregarComFoco} className={classeSecundario}>
            <RefreshCw aria-hidden="true" className="size-5" />
            {t.visualizador.tentarDeNovo}
          </button>
        </>
      )}
      {avisoAr &&
        (ar === "ar-falhou" ? (
          <AvisoVisualizador
            id={idAvisoAr}
            tipo="info"
            titulo={t.visualizador.arFalhouTitulo}
            texto={t.visualizador.arFalhouTexto}
          />
        ) : (
          <AvisoVisualizador
            id={idAvisoAr}
            tipo="info"
            titulo={t.visualizador.arIndisponivelTitulo}
            texto={t.visualizador.arIndisponivelTexto}
          />
        ))}

      {botaoVerNaMesa &&
        (barraFixa ? (
          <>
            {/* Espaço para a barra fixa não cobrir o fim da página. */}
            <div aria-hidden="true" className="h-28" />
            <div className="movimento-subir fixed inset-x-0 bottom-0 z-30 bg-marca-superficie shadow-flutuante">
              <div className="mx-auto max-w-3xl px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {botaoVerNaMesa}
              </div>
            </div>
          </>
        ) : (
          botaoVerNaMesa
        ))}

      {arPermitido && folhaSolicitada && (
        <FolhaComoFunciona
          folhaRef={folhaRef}
          aoAbrirCamera={aoAbrirCamera}
          fecharFolha={fecharFolha}
          aoClicarNaFolha={aoClicarNaFolha}
          aoCancelarFolha={aoCancelarFolha}
          aoTeclarNaFolha={aoTeclarNaFolha}
          podeAbrir={carga === "pronto" && situacao === "pronto"}
          percentual={percentual}
        />
      )}
    </div>
  );
}
