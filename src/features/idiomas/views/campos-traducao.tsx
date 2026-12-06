"use client";

// Campos opcionais de tradução no painel (categoria e produto), um grupo por idioma ligado.
import { NOMES_IDIOMA_PAINEL, type IdiomaExtra, type TextoTraduzido, type Traducoes } from "../models/idiomas";

/** Props dos campos de tradução. */
type PropsCamposTraducao = {
  /** Idiomas extras ligados na Aparência; sem nenhum, nada aparece. */
  habilitados: readonly IdiomaExtra[];
  /** Traduções em edição (inclui as de idiomas desligados, que ficam guardadas). */
  valor: Traducoes;
  /** Recebe as traduções atualizadas. */
  onChange: (traducoes: Traducoes) => void;
  /** Prefixo dos ids, único por formulário. */
  prefixo: string;
  /** Limite do nome (o mesmo do português). */
  limiteNome: number;
  /** Limite da descrição; ausente quando o item não tem descrição (categoria). */
  limiteDescricao?: number;
  /** Classes do painel para rótulo e campo, para seguir o visual do formulário. */
  classes: { rotulo: string; campo: string; mensagem: string };
};

/**
 * Um grupo "Inglês (opcional)" / "Espanhol (opcional)" com nome e, no produto, descrição.
 * DECISÃO: campos vazios são permitidos; no cardápio, o que não foi traduzido aparece em português.
 */
export function CamposTraducao({ habilitados, valor, onChange, prefixo, limiteNome, limiteDescricao, classes }: PropsCamposTraducao) {
  if (habilitados.length === 0) return null;

  /** Atualiza um campo de um idioma sem mexer nos demais. */
  function alterar(idioma: IdiomaExtra, campo: keyof TextoTraduzido, texto: string) {
    onChange({ ...valor, [idioma]: { ...valor[idioma], [campo]: texto } });
  }

  return <>
    {habilitados.map((idioma) => (
      <fieldset key={idioma} aria-describedby={`${prefixo}-${idioma}-ajuda`} className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">{NOMES_IDIOMA_PAINEL[idioma]} (opcional)</legend>
        <label className={classes.rotulo}>Nome em {NOMES_IDIOMA_PAINEL[idioma].toLowerCase()}
          <input className={classes.campo} autoComplete="off" maxLength={limiteNome} lang={idioma}
            value={valor[idioma]?.nome ?? ""} onChange={(evento) => alterar(idioma, "nome", evento.target.value)} />
        </label>
        {limiteDescricao !== undefined && (
          <label className={classes.rotulo}>Descrição em {NOMES_IDIOMA_PAINEL[idioma].toLowerCase()}
            <textarea className={classes.campo} rows={3} maxLength={limiteDescricao} lang={idioma}
              value={valor[idioma]?.descricao ?? ""} onChange={(evento) => alterar(idioma, "descricao", evento.target.value)} />
          </label>
        )}
        <p id={`${prefixo}-${idioma}-ajuda`} className={classes.mensagem}>Sem tradução, o cardápio mostra o texto em português.</p>
      </fieldset>
    ))}
  </>;
}
