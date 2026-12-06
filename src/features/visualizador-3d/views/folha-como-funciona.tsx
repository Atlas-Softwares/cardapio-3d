// Folha "Ver o prato na sua mesa" (tela 5 do Figma): explica os 3 passos antes de
// abrir a câmera, só na primeira vez. É um <dialog> nativo preso à base da tela.
import { Camera, Hand, ScanLine } from "lucide-react";
import { useId } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

import type { VerNaMesa } from "../view-models/use-ver-na-mesa";

/** Props da folha: as ações vêm do hook useVerNaMesa. */
type FolhaComoFuncionaProps = Pick<
  VerNaMesa,
  "folhaRef" | "aoAbrirCamera" | "fecharFolha" | "aoClicarNaFolha" | "aoCancelarFolha" | "aoTeclarNaFolha"
> & {
  /** Se a câmera já pode abrir (3D carregado e AR disponível). */
  podeAbrir: boolean;
  /** Percentual da carga do 3D, mostrado enquanto não pode abrir. */
  percentual: number;
};

/** Ícone de cada um dos 3 passos; os textos vêm do dicionário (português = DESIGN.md). */
const ICONES_PASSOS = [Camera, ScanLine, Hand] as const;

/** Folha com os passos e os botões "Abrir a câmera" e "Agora não". */
export function FolhaComoFunciona({
  folhaRef,
  aoAbrirCamera,
  fecharFolha,
  aoClicarNaFolha,
  aoCancelarFolha,
  aoTeclarNaFolha,
  podeAbrir,
  percentual,
}: FolhaComoFuncionaProps) {
  const titulo = useId();
  const { t } = useIdioma();
  return (
    <dialog
      ref={folhaRef}
      aria-labelledby={titulo}
      tabIndex={-1}
      onClick={aoClicarNaFolha}
      onCancel={aoCancelarFolha}
      onKeyDown={aoTeclarNaFolha}
      onClose={fecharFolha}
      // Folha presa à base: largura total no celular, até 28rem no desktop.
      className="movimento-dialogo movimento-folha mx-auto mt-auto mb-0 w-full max-w-md rounded-t-folha bg-marca-superficie p-0 text-marca-texto shadow-flutuante outline-none backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-5 px-6 pt-3 pb-6">
        <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-marca-borda" />
        <h2 id={titulo} className="text-lg leading-6 font-semibold">
          {t.visualizador.folhaTitulo}
        </h2>
        <ol className="flex flex-col gap-4">
          {t.visualizador.passos.map(({ titulo: tituloPasso, texto }, indice) => {
            const Icone = ICONES_PASSOS[indice];
            return <li key={tituloPasso} className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-controle bg-marca-superficie-2 text-marca-foco">
                <Icone aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="font-semibold">{tituloPasso}</p>
                <p className="text-sm leading-5 text-marca-texto-suave">{texto}</p>
              </div>
            </li>;
          })}
        </ol>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={aoAbrirCamera}
            disabled={!podeAbrir}
            className="movimento-pressionar inline-flex min-h-toque-principal w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-marca-primaria px-5 font-semibold text-marca-sobre-primaria focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco disabled:cursor-wait disabled:opacity-70"
          >
            <Camera aria-hidden="true" className="size-5" />
            {podeAbrir ? t.visualizador.abrirCamera : t.visualizador.preparandoPercentual(percentual)}
          </button>
          <button
            type="button"
            onClick={fecharFolha}
            className="movimento-pressionar min-h-toque w-full cursor-pointer rounded-full font-semibold text-marca-texto underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
          >
            {t.visualizador.agoraNao}
          </button>
        </div>
      </div>
    </dialog>
  );
}
