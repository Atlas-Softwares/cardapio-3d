import { useEffect, useState } from "react";
import { lerMesa } from "../models/chamados";
import { consultarMesa } from "../services/acoes-chamados";

/** Mesa e token do QR guardados na aba (sessionStorage), por restaurante. */
type MesaGuardada = {
  /** Número da mesa. */
  mesa: number;
  /** Token do QR impresso (vazio em links antigos). */
  token: string;
};

/** Lê a mesa guardada; o formato antigo (só o número) volta sem token. */
function lerGuardada(valor: string | null): MesaGuardada | null {
  if (valor === null) return null;
  try {
    const dados: unknown = JSON.parse(valor);
    if (typeof dados === "object" && dados !== null) {
      const { mesa, token } = dados as Record<string, unknown>;
      const numero = lerMesa(mesa);
      return numero === null ? null : { mesa: numero, token: typeof token === "string" ? token : "" };
    }
  } catch {
    // Valor antigo ou corrompido: cai na leitura do número abaixo.
  }
  const numero = lerMesa(valor);
  return numero === null ? null : { mesa: numero, token: "" };
}

/**
 * Restaura a mesa desta aba por restaurante e consulta a disponibilidade pública.
 * `parametro` é o ?mesa=N e `token` o ?t=... do QR impresso; o servidor confere os dois.
 */
export function useMesaNaAba(slug: string, parametro: string | null, token: string | null = null) {
  const [estado, setEstado] = useState<{
    slug: string; parametro: string | null; token: string | null; mesa: number; aceita: boolean; tokenMesa: string;
  }>();
  useEffect(() => {
    const chave = `cardapio:mesa:${slug}`;
    const mesaDaUrl = lerMesa(parametro);
    let atual: MesaGuardada | null = mesaDaUrl === null ? null : { mesa: mesaDaUrl, token: token ?? "" };
    try {
      if (parametro === null) atual = lerGuardada(sessionStorage.getItem(chave));
      else if (atual === null) sessionStorage.removeItem(chave);
      else sessionStorage.setItem(chave, JSON.stringify(atual));
    } catch {
      // O endereço atual também funciona quando o navegador bloqueia armazenamento.
    }
    if (atual === null) return;
    const { mesa, token: tokenMesa } = atual;
    let ativo = true;
    void consultarMesa(slug, mesa, tokenMesa).catch(() => false).then((aceita) => {
      if (ativo) setEstado({ slug, parametro, token, mesa, aceita, tokenMesa });
    });
    return () => { ativo = false; };
  }, [slug, parametro, token]);
  return estado?.slug === slug && estado.parametro === parametro && estado.token === token ? estado : undefined;
}
