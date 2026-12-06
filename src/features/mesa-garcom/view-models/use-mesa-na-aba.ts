import { useEffect, useState } from "react";
import { lerMesa } from "../models/chamados";
import { consultarMesa } from "../services/acoes-chamados";

/** Restaura a mesa desta aba por restaurante e consulta a disponibilidade pública. */
export function useMesaNaAba(slug: string, parametro: string | null) {
  const [estado, setEstado] = useState<{ slug: string; parametro: string | null; mesa: number; aceita: boolean }>();
  useEffect(() => {
    const chave = `cardapio:mesa:${slug}`;
    let mesa = lerMesa(parametro);
    try {
      if (parametro === null) mesa = lerMesa(sessionStorage.getItem(chave));
      else if (mesa === null) sessionStorage.removeItem(chave);
      else sessionStorage.setItem(chave, String(mesa));
    } catch {
      // O endereço atual também funciona quando o navegador bloqueia armazenamento.
    }
    if (mesa === null) return;
    const numero = mesa;
    let ativo = true;
    void consultarMesa(slug, numero).catch(() => false).then((aceita) => {
      if (ativo) setEstado({ slug, parametro, mesa: numero, aceita });
    });
    return () => { ativo = false; };
  }, [slug, parametro]);
  return estado?.slug === slug && estado.parametro === parametro ? estado : undefined;
}
