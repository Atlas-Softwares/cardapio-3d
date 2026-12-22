"use client";

import { useDeferredValue, useRef, useState, ViewTransition, type FormEvent } from "react";
import { ordenarCategorias } from "@/features/cardapio/models/categoria";
import { idiomasAtivos, type Traducoes } from "@/features/idiomas/models/idiomas";
import { CamposTraducao } from "@/features/idiomas/views/campos-traducao";
import { DialogoConfirmacao, useConfirmacao } from "../view-models/use-confirmacao";
import { usePainel } from "../view-models/painel-store";
import type { EdicaoPainel } from "../models/painel";
import { classesPainel } from "./classes-painel";

/** Edita, remove e reposiciona categorias na ordem em que aparecem. */
export function CategoriasView() {
  const { dados, editar, salvando } = usePainel();
  const [nome, setNome] = useState("");
  const [traducoes, setTraducoes] = useState<Traducoes>({});
  // Sem idiomas ativos (MVP só em português) os campos somem e as traduções salvas não são enviadas nem apagadas.
  const habilitados = idiomasAtivos(dados.restaurante.idiomas);
  const [id, setId] = useState<string>();
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean }>();
  const linhas = useDeferredValue(dados.categorias);
  const atuais = ordenarCategorias(dados.categorias);
  const idsAtuais = new Set(atuais.map(({ id }) => id));
  const categorias = linhas.length === atuais.length ? atuais : ordenarCategorias(linhas);
  const { pedido, confirmar, responder } = useConfirmacao();
  const campoNome = useRef<HTMLInputElement>(null);
  const tituloLista = useRef<HTMLHeadingElement>(null);
  const erroNome = mensagem?.erro && /^(Informe um nome válido|Já existe .* com esse nome)/.test(mensagem.texto);

  /** Aplica uma operação de categoria e devolve se foi concluída. */
  async function executar(edicao: EdicaoPainel, sucesso: string) {
    const erro = await editar(edicao);
    setMensagem({ texto: erro ?? sucesso, erro: Boolean(erro) });
    return !erro;
  }

  /** Salva a categoria em edição ou cria uma nova. */
  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    // Sem idioma ligado, as traduções não são enviadas e as gravadas ficam como estão.
    const comTraducoes = habilitados.length > 0 ? { traducoes } : {};
    if (await executar({ tipo: "categoria", nome, id, ...comTraducoes }, "Categoria salva.")) {
      setId(undefined);
      setNome("");
      setTraducoes({});
    }
  }

  return <div className={classesPainel.colunas}>
    <section className={classesPainel.secao} aria-labelledby="categorias-lista">
      <h2 ref={tituloLista} tabIndex={-1} className={classesPainel.subtitulo} id="categorias-lista">Categorias</h2>
      {categorias.length === 0 ? <p>Adicione uma categoria para organizar os produtos.</p> :
        <ol className={classesPainel.lista}>{categorias.map((categoria, indice) =>
          <ViewTransition key={categoria.id} default="none" enter="linha-painel" exit="linha-painel">
          <li className={classesPainel.linha} inert={!idsAtuais.has(categoria.id)}>
            <strong>{categoria.nome}</strong>
            <div className={classesPainel.acoes}>
              <button className={classesPainel.secundario} aria-label={`Editar ${categoria.nome}`}
                onClick={() => {
                  setNome(categoria.nome);
                  setTraducoes(categoria.traducoes ?? {});
                  setId(categoria.id);
                  setMensagem(undefined);
                  campoNome.current?.focus();
                }}>Editar</button>
              <button className={classesPainel.secundario} aria-label={`Subir ${categoria.nome}`} disabled={salvando || linhas !== dados.categorias || indice === 0}
                onClick={() => executar({ tipo: "ordenar-categoria", id: categoria.id, sentido: -1 }, "Ordem atualizada.")}>Subir</button>
              <button className={classesPainel.secundario} aria-label={`Descer ${categoria.nome}`} disabled={salvando || linhas !== dados.categorias || indice === categorias.length - 1}
                onClick={() => executar({ tipo: "ordenar-categoria", id: categoria.id, sentido: 1 }, "Ordem atualizada.")}>Descer</button>
              <button className={classesPainel.excluir} aria-label={`Excluir ${categoria.nome}`} disabled={salvando} onClick={async () => {
                const confirmado = await confirmar({
                  titulo: `Excluir a categoria “${categoria.nome}”?`,
                  texto: "Ela sai do cardápio na hora. Não dá para desfazer.",
                  confirmar: "Excluir categoria",
                });
                if (!confirmado) return;
                if (await executar({ tipo: "excluir-categoria", id: categoria.id }, "Categoria excluída.")) {
                  tituloLista.current?.focus();
                  if (id === categoria.id) {
                    setId(undefined);
                    setNome("");
                    setTraducoes({});
                  }
                }
              }}>Excluir</button>
            </div>
          </li></ViewTransition>)}</ol>}
      <DialogoConfirmacao pedido={pedido} responder={responder} />
    </section>
    <section className={classesPainel.secao} aria-labelledby="categoria-form">
      <h2 className={classesPainel.subtitulo} id="categoria-form">{id ? "Editar categoria" : "Nova categoria"}</h2>
      <form className={classesPainel.formulario} onSubmit={salvar}>
        <label className={classesPainel.rotulo}>Nome da categoria<input ref={campoNome} className={classesPainel.campo} autoComplete="off" required maxLength={80} value={nome}
          aria-invalid={erroNome || undefined} aria-describedby={erroNome ? "categoria-erro" : undefined}
          onChange={(evento) => setNome(evento.target.value)} /></label>
        <CamposTraducao habilitados={habilitados} valor={traducoes} onChange={setTraducoes} prefixo="categoria"
          limiteNome={80} classes={classesPainel} />
        <div className={classesPainel.acoes}>
          <button className={classesPainel.botao} disabled={salvando}>Salvar categoria</button>
          {id && <button className={classesPainel.secundario} type="button" onClick={() => {
            setId(undefined);
            setNome("");
            setTraducoes({});
            setMensagem(undefined);
            campoNome.current?.focus();
          }}>Cancelar</button>}
        </div>
        <p id="categoria-erro" role="alert" className={mensagem?.erro ? classesPainel.erro : "sr-only"}>{mensagem?.erro ? mensagem.texto : ""}</p>
        <p role="status" className={mensagem && !mensagem.erro ? classesPainel.mensagem : "sr-only"}>{!mensagem?.erro ? mensagem?.texto : ""}</p>
      </form>
    </section>
  </div>;
}
