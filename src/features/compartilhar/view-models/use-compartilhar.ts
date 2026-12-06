"use client";

// Estado do botão "Compartilhar": folha do sistema quando existe; senão, copia o link.
import { useEffect, useState } from "react";
import { enderecoParaCompartilhar, type DadosCompartilhamento } from "../models/compartilhamento";

/** Resultado do último toque, mostrado (e anunciado) ao lado do botão. */
export type SituacaoCompartilhar = "ocioso" | "copiado" | "falhou";

/** Tempo em que "Link copiado" fica na tela antes de sumir. */
export const DURACAO_AVISO_MS = 4000;

/** Copia pelo Clipboard API; falha em contexto inseguro (http) ou sem permissão. */
async function copiar(texto: string) {
  if (!navigator.clipboard?.writeText) throw new Error("Área de transferência indisponível.");
  await navigator.clipboard.writeText(texto);
}

/** Compartilha o prato e diz o que aconteceu, para a tela anunciar. */
export function useCompartilhar(dados: DadosCompartilhamento) {
  const [situacao, setSituacao] = useState<SituacaoCompartilhar>("ocioso");
  const [endereco, setEndereco] = useState(dados.url ?? dados.caminho);

  // O aviso "Link copiado" some sozinho; o de falha fica até o próximo toque.
  useEffect(() => {
    if (situacao !== "copiado") return;
    const relogio = setTimeout(() => setSituacao("ocioso"), DURACAO_AVISO_MS);
    return () => clearTimeout(relogio);
  }, [situacao]);

  /** Abre a folha de compartilhar do aparelho ou, sem ela, copia o link. */
  async function compartilhar() {
    const url = enderecoParaCompartilhar(dados, window.location.origin);
    setEndereco(url);
    setSituacao("ocioso");
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: dados.titulo, text: dados.texto, url });
        return;
      } catch (erro) {
        // Cancelar a folha não é erro. Outras falhas (ex.: sem permissão) caem na cópia.
        if (erro instanceof DOMException && erro.name === "AbortError") return;
      }
    }
    try {
      await copiar(url);
      setSituacao("copiado");
    } catch {
      setSituacao("falhou");
    }
  }

  return { situacao, endereco, compartilhar };
}
