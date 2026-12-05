import type { ModelViewerElement } from "@google/model-viewer";
import { useEffect, useRef, useState } from "react";

/** Estado da carga 3D, independente da disponibilidade de AR. */
type Carga = "capa" | "carregando" | "pronto" | "erro";

/** Estado da ativação de AR reportado pelo elemento. */
type Ar = "ar-indisponivel" | "ar-falhou" | "disponivel" | "verificando";

/** Gera um identificador de cache exclusivo a cada nova tentativa de carga. */
let repeticoes = 0;

/** Carrega o visualizador após a interação e acompanha os eventos do elemento. */
export function useVisualizador3D(glbUrl: string, arPermitido: boolean) {
  const elementoRef = useRef<ModelViewerElement>(null);
  const [tentativa, setTentativa] = useState(0);
  const [carga, setCarga] = useState<Carga>("capa");
  const [percentual, setPercentual] = useState(0);
  const [ar, setAr] = useState<Ar>("verificando");

  useEffect(() => {
    const elemento = elementoRef.current;
    if (!tentativa || !elemento) return;

    let ativo = true;
    let verificacao: ReturnType<typeof setInterval> | undefined;
    let limiteVerificacao: ReturnType<typeof setTimeout> | undefined;

    /** Encerra a consulta de suporte e cancela seu prazo. */
    function encerrarVerificacao() {
      clearInterval(verificacao);
      clearTimeout(limiteVerificacao);
      verificacao = undefined;
    }

    /** Atualiza o percentual durante a carga inicial do GLB. */
    function aoProgresso(evento: Event) {
      const { totalProgress, reason } = (evento as CustomEvent<{
        /** Fração concluída entre zero e um. */
        totalProgress: number;
        /** Operação que originou o evento. */
        reason?: string;
      }>).detail;
      if (!reason || reason === "model-load") {
        setPercentual(Math.round(totalProgress * 100));
      }
    }

    /** Consulta o suporte após o model-viewer resolver seus modos de AR. */
    function verificarAr() {
      if (!arPermitido || !elemento?.canActivateAR) return;
      setAr((atual) => atual === "ar-falhou" ? atual : "disponivel");
      encerrarVerificacao();
    }

    /** Conclui o carregamento e atualiza o suporte disponível. */
    function aoCarregar() {
      setCarga("pronto");
      verificarAr();
      setAr((atual) => atual === "verificando" ? "ar-indisponivel" : atual);
      // DECISÃO: aguarda suporte tardio por até 5 segundos após a carga do GLB.
      if (verificacao !== undefined && limiteVerificacao === undefined) {
        limiteVerificacao = setTimeout(encerrarVerificacao, 5000);
      }
    }

    /** Mantém a opção de repetir a carga em caso de erro. */
    function aoErro() {
      encerrarVerificacao();
      setCarga("erro");
    }

    /** Preserva o 3D após falhas de abertura no visualizador de AR. */
    function aoEstadoAr(evento: Event) {
      if ((evento as CustomEvent<{ status: string }>).detail.status === "failed") {
        encerrarVerificacao();
        setAr("ar-falhou");
      }
    }

    elemento.addEventListener("progress", aoProgresso);
    elemento.addEventListener("load", aoCarregar);
    elemento.addEventListener("error", aoErro);
    elemento.addEventListener("ar-status", aoEstadoAr);

    // O src entra após o registro dos listeners, inclusive quando a biblioteca já está em cache.
    void import("@google/model-viewer").then(() => {
      if (!ativo) return;
      // DECISÃO: canActivateAR resolve de forma assíncrona e não emite evento de disponibilidade.
      if (arPermitido) verificacao = setInterval(verificarAr, 250);
      // DECISÃO: o fragmento evita reutilizar a falha no cache interno do
      // model-viewer e preserva o caminho e os parâmetros enviados ao servidor.
      const src = tentativa === 1
        ? glbUrl
        : `${glbUrl}${glbUrl.includes("#") ? "&" : "#"}tentativa-3d=${++repeticoes}`;
      elemento.setAttribute("src", src);
    }).catch(() => {
      if (ativo) aoErro();
    });

    return () => {
      ativo = false;
      encerrarVerificacao();
      elemento.removeEventListener("progress", aoProgresso);
      elemento.removeEventListener("load", aoCarregar);
      elemento.removeEventListener("error", aoErro);
      elemento.removeEventListener("ar-status", aoEstadoAr);
    };
  }, [tentativa, glbUrl, arPermitido]);

  /** Inicia uma nova tentativa com um elemento sem o erro da carga anterior. */
  function carregar() {
    setCarga("carregando");
    setPercentual(0);
    setAr("verificando");
    setTentativa((atual) => atual + 1);
  }

  /** Abre AR no gesto do usuário e trata falhas da API, incluindo a conversão para USDZ. */
  function abrirAr() {
    const elemento = elementoRef.current;
    if (!arPermitido || !elemento?.canActivateAR) return;
    void elemento.activateAR().catch(() => {
      if (elementoRef.current === elemento) setAr("ar-falhou");
    });
  }

  return { elementoRef, tentativa, carga, percentual, ar, carregar, abrirAr };
}
