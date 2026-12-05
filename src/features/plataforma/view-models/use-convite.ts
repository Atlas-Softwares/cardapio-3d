import { useState, useTransition } from "react";
import { convidarAdmin } from "../services/acoes-plataforma";

/** Resposta da ação de convite: credencial (só para conta nova) ou erro. */
type ResultadoConvite = Awaited<ReturnType<typeof convidarAdmin>>;

/** Mantém a resposta do convite apenas na tela e nunca a reenvia à ação. */
export function useConvite(restauranteId: string) {
  const [resultado, setResultado] = useState<ResultadoConvite>();
  const [pendente, iniciar] = useTransition();

  /** Envia o e-mail e recebe a senha somente se uma nova conta for criada. */
  function convidar(formulario: FormData) {
    setResultado(undefined);
    iniciar(async () => {
      try {
        setResultado(await convidarAdmin(restauranteId, formulario));
      } catch {
        setResultado({ erro: "Não foi possível enviar o convite. Tente novamente." });
      }
    });
  }

  /** Descarta a senha exibida. */
  function dispensar() {
    setResultado(undefined);
  }

  return { resultado, pendente, convidar, dispensar };
}
