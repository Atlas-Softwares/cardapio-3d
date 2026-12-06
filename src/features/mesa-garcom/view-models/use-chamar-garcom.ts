import { useEffect, useRef, useState } from "react";
import { INTERVALO_CHAMADO_MS, type MotivoChamado } from "../models/chamados";
import { enviarChamado } from "../services/acoes-chamados";

/** Controla o envio e a trava do botão de atendimento da mesa (token = assinatura do QR da mesa). */
export function useChamarGarcom(slug: string, mesa: number, token: string) {
  const [segundos, setSegundos] = useState(0);
  const [pendente, setPendente] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [indisponivel, setIndisponivel] = useState(false);
  const [liberarEm, setLiberarEm] = useState(0);
  const enviando = useRef(false);

  useEffect(() => {
    if (!liberarEm) return;
    /** Exibe o prazo pelo relógio para compensar pausas da aba. */
    function atualizar() {
      const restante = Math.max(0, Math.ceil((liberarEm - Date.now()) / 1000));
      setSegundos(restante);
      if (!restante) setLiberarEm(0);
    }
    const intervalo = setInterval(atualizar, 1000);
    return () => clearInterval(intervalo);
  }, [liberarEm]);

  /** Solicita atendimento e informa se a folha pode fechar. */
  async function solicitar(motivo: MotivoChamado) {
    if (enviando.current || segundos || indisponivel) return false;
    enviando.current = true;
    setPendente(true);
    setMensagem("");
    setErro("");
    try {
      const retorno = await enviarChamado(slug, mesa, motivo, token);
      if (retorno.tipo === "indisponivel") {
        setIndisponivel(true);
        setErro("Os chamados estão indisponíveis para esta mesa.");
        return true;
      }
      const espera = retorno.tipo === "enviado" ? INTERVALO_CHAMADO_MS : retorno.espera;
      if (espera > 0) {
        setLiberarEm(Date.now() + espera);
        setSegundos(Math.ceil(espera / 1000));
      }
      if (retorno.tipo === "enviado") setMensagem("A equipe foi avisada.");
      else if (retorno.tipo === "aberto") setMensagem("A equipe já tem esse pedido.");
      else setMensagem("Aguarde antes de fazer outro chamado.");
      return true;
    } catch {
      setErro("Não foi possível enviar. Tente novamente.");
      return false;
    } finally {
      enviando.current = false;
      setPendente(false);
    }
  }

  return { segundos, pendente, mensagem, erro, indisponivel, solicitar };
}
