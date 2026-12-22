import { useRef, useState, useTransition } from "react";
import { convidarAdmin } from "../services/acoes-plataforma";

/** Resposta da ação de convite, que pode trazer uma credencial recém-emitida. */
type ResultadoConvite = Awaited<ReturnType<typeof convidarAdmin>>;

/** Mantém a resposta do convite apenas na tela e nunca a reenvia à ação. */
export function useConvite(restauranteId: string) {
  const [resultado, setResultado] = useState<ResultadoConvite>();
  // O React limpa o formulário depois da ação; o último e-mail volta como valor inicial
  // para reenviar ao mesmo administrador ou corrigir um erro sem digitar tudo de novo.
  const [email, setEmail] = useState("");
  const [pendente, iniciar] = useTransition();
  const versao = useRef(0);

  /** Envia o e-mail e exibe apenas a resposta da solicitação ainda aberta. */
  function convidar(formulario: FormData) {
    setResultado(undefined);
    setEmail(String(formulario.get("email") ?? ""));
    const atual = ++versao.current;
    iniciar(async () => {
      let resposta: ResultadoConvite;
      try {
        resposta = await convidarAdmin(restauranteId, formulario);
      } catch {
        resposta = { erro: "Não foi possível enviar o convite. Tente novamente." };
      }
      if (atual === versao.current) setResultado(resposta);
    });
  }

  /** Descarta a senha exibida. */
  function dispensar() {
    versao.current++;
    setResultado(undefined);
  }

  return { resultado, email, pendente, convidar, dispensar };
}
