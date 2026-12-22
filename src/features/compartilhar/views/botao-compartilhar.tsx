"use client";

// Botão "Compartilhar" da página do prato, nas cores do restaurante.
import { Check, Share2 } from "lucide-react";
import { useId } from "react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";
import type { DadosCompartilhamento } from "../models/compartilhamento";
import { useCompartilhar } from "../view-models/use-compartilhar";

/** Props do botão. */
type BotaoCompartilharProps = {
  /** Título, texto e endereço do prato. */
  dados: DadosCompartilhamento;
};

/**
 * Abre a folha de compartilhar do celular. Sem ela (a maioria dos computadores), copia o
 * link e mostra "Link copiado", anunciado pelo leitor de tela. Se nem copiar der (ex.: página
 * em http), mostra o endereço num campo selecionável para copiar à mão.
 */
export function BotaoCompartilhar({ dados }: BotaoCompartilharProps) {
  const { situacao, endereco, compartilhar } = useCompartilhar(dados);
  const idEndereco = useId();
  const { t } = useIdioma();
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => void compartilhar()}
          className="movimento-pressionar inline-flex min-h-toque cursor-pointer items-center gap-2 rounded-full border border-marca-borda-campo bg-marca-superficie px-4 font-semibold text-marca-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
        >
          <Share2 aria-hidden="true" className="size-5 text-marca-foco" />
          {t.compartilhar.botao}
        </button>
        {/* Região sempre presente: o leitor anuncia quando o texto aparece. */}
        <p role="status" className="text-sm font-semibold text-marca-texto">
          {situacao === "copiado" && (
            <span className="movimento-aparecer inline-flex items-center gap-1">
              <Check aria-hidden="true" className="size-4 text-marca-foco" />
              {t.compartilhar.copiado}
            </span>
          )}
          {situacao === "falhou" && <label htmlFor={idEndereco}>{t.compartilhar.falhou}</label>}
        </p>
      </div>
      {situacao === "falhou" && (
        <input
          id={idEndereco}
          readOnly
          value={endereco}
          onFocus={(evento) => evento.currentTarget.select()}
          className="movimento-aparecer min-h-toque w-full max-w-md rounded-controle border border-marca-borda-campo bg-marca-superficie px-3 text-sm text-marca-texto"
        />
      )}
    </div>
  );
}
