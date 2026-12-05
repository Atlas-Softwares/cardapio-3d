"use client";

import { useState, type FormEvent } from "react";
import { ordenarCategorias } from "@/features/cardapio/models/categoria";
import { usePainel } from "../view-models/painel-store";
import type { EdicaoPainel } from "../services/edicoes-painel";
import css from "./painel.module.css";

/** Edita, remove e reposiciona categorias na ordem em que aparecem. */
export function CategoriasView() {
  const { dados, editar } = usePainel();
  const [nome, setNome] = useState("");
  const [id, setId] = useState<string>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const categorias = ordenarCategorias(dados.categorias);

  /** Aplica uma operação de categoria e devolve se foi concluída. */
  function executar(edicao: EdicaoPainel, sucesso: string) {
    const erro = editar(edicao);
    setMensagem({ texto: erro ?? sucesso, erro: Boolean(erro) });
    return !erro;
  }

  /** Salva a categoria em edição ou cria uma nova. */
  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (executar({ tipo: "categoria", nome, id }, "Categoria salva.")) {
      setId(undefined);
      setNome("");
    }
  }

  return <div className={css.grid}>
    <section className={css.section} aria-labelledby="categorias-lista">
      <h2 id="categorias-lista">Categorias</h2>
      {categorias.length === 0 ? <p>Adicione uma categoria para organizar os produtos.</p> :
        <ol className={css.rows}>{categorias.map((categoria, indice) =>
          <li className={css.row} key={categoria.id}>
            <strong>{categoria.nome}</strong>
            <div className={css.actions}>
              <button className={css.secondary} aria-label={`Editar ${categoria.nome}`}
                onClick={() => { setNome(categoria.nome); setId(categoria.id); setMensagem(undefined); }}>Editar</button>
              <button className={css.secondary} aria-label={`Subir ${categoria.nome}`} disabled={indice === 0}
                onClick={() => executar({ tipo: "ordenar-categoria", id: categoria.id, sentido: -1 }, "Ordem atualizada.")}>Subir</button>
              <button className={css.secondary} aria-label={`Descer ${categoria.nome}`} disabled={indice === categorias.length - 1}
                onClick={() => executar({ tipo: "ordenar-categoria", id: categoria.id, sentido: 1 }, "Ordem atualizada.")}>Descer</button>
              <button className={css.danger} aria-label={`Excluir ${categoria.nome}`} onClick={() => {
                if (executar({ tipo: "excluir-categoria", id: categoria.id }, "Categoria excluída.") && id === categoria.id) {
                  setId(undefined);
                  setNome("");
                }
              }}>Excluir</button>
            </div>
          </li>)}</ol>}
    </section>
    <section className={css.section} aria-labelledby="categoria-form">
      <h2 id="categoria-form">{id ? "Editar categoria" : "Nova categoria"}</h2>
      <form className={css.fields} onSubmit={salvar}>
        <label>Nome da categoria<input autoComplete="off" required maxLength={80} value={nome}
          onChange={(evento) => setNome(evento.target.value)} /></label>
        <div className={css.actions}>
          <button className={css.button}>Salvar categoria</button>
          {id && <button className={css.secondary} type="button" onClick={() => {
            setId(undefined);
            setNome("");
            setMensagem(undefined);
          }}>Cancelar</button>}
        </div>
        {mensagem && <p className={mensagem.erro ? css.error : css.message} role={mensagem.erro ? "alert" : "status"}>{mensagem.texto}</p>}
      </form>
    </section>
  </div>;
}
