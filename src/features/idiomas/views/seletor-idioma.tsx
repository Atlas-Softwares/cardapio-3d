"use client";

// Seletor discreto de idioma no cabeçalho do cardápio (só aparece com inglês ou espanhol ligados).
import { Languages } from "lucide-react";
import { useId } from "react";
import { IDIOMAS, lerIdioma, NOMES_IDIOMA } from "../models/idiomas";
import { useIdioma } from "../view-models/contexto-idioma";

/**
 * Mostra só a sigla (PT, EN, ES) para caber no cabeçalho de 390 px; a escolha é um `<select>`
 * nativo transparente por cima, que abre a lista do próprio aparelho com os nomes completos.
 * DECISÃO: `<select>` nativo em vez de menu próprio: teclado, leitor de tela e celular já funcionam.
 */
export function SeletorIdioma() {
  const { idioma, habilitados, trocar, t } = useIdioma();
  const id = useId();
  if (habilitados.length === 0) return null;
  const opcoes = IDIOMAS.filter((opcao) => opcao === "pt" || habilitados.includes(opcao));
  return (
    <div className="relative flex min-h-toque min-w-toque shrink-0 items-center justify-center rounded-controle has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-current">
      <label htmlFor={id} className="sr-only">{t.idioma.rotulo}</label>
      <span aria-hidden="true"
        className="pointer-events-none flex items-center gap-1 rounded-controle border border-current px-1.5 py-1 text-xs leading-4 font-semibold uppercase">
        <Languages className="size-3.5" />
        {idioma}
      </span>
      <select id={id} value={idioma}
        onChange={(evento) => {
          const escolhido = lerIdioma(evento.target.value);
          if (escolhido) trocar(escolhido);
        }}
        className="absolute inset-0 cursor-pointer opacity-0">
        {opcoes.map((opcao) => <option key={opcao} value={opcao} lang={opcao}>{NOMES_IDIOMA[opcao]}</option>)}
      </select>
    </div>
  );
}
