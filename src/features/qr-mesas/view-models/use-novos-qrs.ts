"use client";

import { useState } from "react";
import { useConfirmacao } from "@/features/admin/view-models/use-confirmacao";
import { gerarNovosQrs } from "../services/acoes-qr-mesas";

/** Resultado anunciado depois de gerar os QRs. */
type Mensagem = {
  /** Texto para a tela e o leitor de tela. */
  texto: string;
  /** Falhou (estilo de erro). */
  erro: boolean;
};

/**
 * Pede confirmação (tom de perigo) e gera novos QRs. A página recarrega os cartões sozinha:
 * a ação usa updateTag, e o Next devolve a página atualizada junto com a resposta.
 */
export function useNovosQrs(slug: string) {
  const { pedido, solicitado, confirmar, responder } = useConfirmacao();
  const [pendente, setPendente] = useState(false);
  const [mensagem, setMensagem] = useState<Mensagem>();

  /** Abre a confirmação e, se aceita, troca a versão dos QRs. */
  async function gerar() {
    const confirmado = await confirmar({
      titulo: "Gerar novos QRs das mesas?",
      texto: "Os cartões já impressos deixam de chamar o garçom. Depois, imprima os novos e troque os cartões de todas as mesas.",
      confirmar: "Gerar novos QRs",
      tom: "perigo",
      icone: false,
    });
    if (!confirmado) return;
    setPendente(true);
    setMensagem(undefined);
    try {
      await gerarNovosQrs(slug);
      setMensagem({ texto: "Novos QRs gerados. Imprima e troque os cartões das mesas.", erro: false });
    } catch {
      setMensagem({ texto: "Não foi possível gerar novos QRs. Tente de novo.", erro: true });
    } finally {
      setPendente(false);
    }
  }

  return { gerar, pendente, mensagem, pedido, solicitado, responder };
}
