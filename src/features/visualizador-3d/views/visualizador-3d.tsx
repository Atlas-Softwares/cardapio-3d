"use client";

import Image from "next/image";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import { atributosAr, podeOferecerAr } from "../models/atributos-ar";
import { useVisualizador3D } from "../view-models/use-visualizador-3d";

/** Dados necessários para exibir um prato no visualizador. */
type PropsVisualizador3D = {
  /** Arquivos, dimensões e configuração do modelo. */
  modelo: Modelo3D;
  /** Nome do prato usado também na descrição acessível. */
  nome: string;
};

/** Estilo compartilhado pelas ações do visualizador, com foco visível. */
const classeBotao = "rounded-md bg-marca-primaria px-4 py-2 font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-primaria";

/** Exibe a capa e reinicia o visualizador quando os arquivos ou a permissão mudam. */
export function Visualizador3D({ modelo, nome }: PropsVisualizador3D) {
  const arPermitido = podeOferecerAr(modelo);
  return (
    <Visualizador
      key={JSON.stringify([modelo.glbUrl, modelo.usdzUrl, arPermitido])}
      modelo={modelo}
      nome={nome}
    />
  );
}

/** Renderiza a capa, a carga e os controles de uma sessão de visualização. */
function Visualizador({ modelo, nome }: PropsVisualizador3D) {
  const arPermitido = podeOferecerAr(modelo);
  const { elementoRef, tentativa, carga, percentual, ar, carregar, abrirAr } =
    useVisualizador3D(modelo.glbUrl, arPermitido);
  const temGlb = modelo.glbUrl.trim() !== "";
  const montaVisualizador = carga === "carregando" || carga === "pronto";

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-stone-100">
        {montaVisualizador && (
          <model-viewer
            key={tentativa}
            ref={elementoRef}
            alt={`Modelo 3D de ${nome}`}
            poster={modelo.posterUrl}
            loading="eager"
            reveal="auto"
            camera-controls
            touch-action="pan-y"
            ar={arPermitido}
            {...(arPermitido ? atributosAr(modelo) : {})}
            className="block h-full w-full"
          >
            <span slot="progress-bar" hidden />
            <button
              slot="ar-button"
              type="button"
              hidden={!arPermitido || carga !== "pronto" || ar !== "disponivel"}
              className={`absolute right-3 bottom-3 ${classeBotao}`}
              onClickCapture={(evento) => {
                // Impede uma segunda ativação pelo listener do slot interno.
                evento.stopPropagation();
                abrirAr();
              }}
            >
              Ver na minha mesa
            </button>
          </model-viewer>
        )}
        {modelo.posterUrl && carga !== "pronto" && (
          <Image
            src={modelo.posterUrl}
            alt={montaVisualizador ? "" : nome}
            fill
            unoptimized
            className="pointer-events-none object-contain"
          />
        )}
      </div>
      {/* min-h-11: alvo de toque de 44 px no celular (achado do teste no navegador). */}
      {carga === "capa" && temGlb && (
        <button type="button" onClick={carregar} className={`min-h-11 ${classeBotao}`}>Ver em 3D</button>
      )}
      {carga === "carregando" && (
        <div className="flex items-center gap-3">
          <progress aria-label="Carregando modelo 3D" max={100} value={percentual} />
          <span aria-hidden="true">{percentual}%</span>
        </div>
      )}
      {carga === "erro" && (
        <div className="space-y-2">
          <p role="alert">Não foi possível carregar o modelo 3D.</p>
          <button type="button" onClick={carregar} className={classeBotao}>Tentar novamente</button>
        </div>
      )}
      {carga === "pronto" && arPermitido && (ar === "ar-indisponivel" || ar === "ar-falhou") && (
        <p role="status" className="text-sm">
          {ar === "ar-falhou"
            ? "Não foi possível abrir a realidade aumentada. Gire o prato em 3D aqui."
            : "Realidade aumentada indisponível neste aparelho. Gire o prato em 3D aqui."}
        </p>
      )}
    </div>
  );
}
