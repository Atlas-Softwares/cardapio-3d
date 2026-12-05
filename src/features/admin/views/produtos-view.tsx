"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ComponentType, type FormEvent } from "react";
import type { Categoria } from "@/features/cardapio/models/categoria";
import { formatarPreco } from "@/features/cardapio/models/preco";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";
import { criarIdLocal, slugDoNome, type ProdutoPainel } from "../models/painel";
import { usePainel } from "../view-models/painel-store";
import css from "./painel.module.css";

/** Contrato do editor encaixado na seção de modelo 3D. */
export type PropsEditorModeloPainel = {
  /** Restaurante do produto em edição. */
  restauranteSlug: string;
  /** Medidas exibidas no formulário, com zero para campos ainda vazios. */
  dimensoes: DimensoesFisicas;
  /** Slug da ficha do produto para o QR de teste no celular. */
  produtoSlug?: string;
  /** Modelo associado ao rascunho, quando existe. */
  valor?: Modelo3D;
  /** Atualiza o modelo do rascunho, inclusive quando removido. */
  onChange: (modelo?: Modelo3D) => void;
};

/** Entradas de composição da tela de produtos. */
type PropsProdutos = {
  /** Editor opcional a ser montado no slot 3D. */
  EditorModelo3D?: ComponentType<PropsEditorModeloPainel>;
};

/** Dados usados para preencher o formulário de inclusão ou edição. */
type PropsFormulario = PropsProdutos & {
  /** Produto existente, quando selecionado na lista. */
  produto?: ProdutoPainel;
  /** Categorias do restaurante ativo. */
  categorias: Categoria[];
  /** Fecha o formulário depois de gravar ou cancelar. */
  concluir: () => void;
};

const camposMedida = [
  ["larguraCm", "Largura (cm)"], ["profundidadeCm", "Profundidade (cm)"], ["alturaCm", "Altura (cm)"],
] as const;
const medidasVazias: DimensoesFisicas = { larguraCm: 0, profundidadeCm: 0, alturaCm: 0 };

/** Exibe e edita um produto, mantendo o rascunho do modelo 3D junto ao formulário. */
function FormularioProduto({ produto, categorias, concluir, EditorModelo3D }: PropsFormulario) {
  const { dados, editar, carregarImagem, reterModelo } = usePainel();
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [dimensoes, setDimensoes] = useState(produto?.dimensoes ?? medidasVazias);
  const [foto, setFoto] = useState(produto?.foto);
  const [modelo, setModelo] = useState(produto?.modelo);
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const categoriaInicial = produto?.categoriaSlug ?? "";
  const restauranteSlug = dados.restaurante.slug;
  const produtoSlug = produto?.slug ?? (slugDoNome(nome) || undefined);

  useEffect(() => { titulo.current?.focus(); }, []);

  /** Valida e grava os campos do produto e o estado retornado pelo editor 3D. */
  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    const campos = new FormData(evento.currentTarget);
    const precoCentavos = Math.round(Number(campos.get("preco")) * 100);
    // DECISÃO: a confirmação anterior expira se as medidas físicas forem editadas.
    const medidasMudaram = modelo && camposMedida.some(([eixo]) => modelo.dimensoes[eixo] !== dimensoes[eixo]);
    const modeloAtualizado: Modelo3D | undefined = modelo && medidasMudaram
      ? { ...modelo, dimensoes, validacaoEscala: "pendente", arHabilitado: false }
      : modelo;
    setSalvando(true);
    try {
      const modeloSalvo = modeloAtualizado && await reterModelo(modeloAtualizado);
      const falha = editar({ tipo: "produto", valor: {
        id: produto?.id ?? criarIdLocal(), restauranteSlug, slug: produtoSlug ?? "",
        nome, descricao: String(campos.get("descricao")), precoCentavos,
        categoriaSlug: String(campos.get("categoria")), dimensoes, modelo: modeloSalvo,
        foto: foto ?? { url: "", descricao: "", ilustrativa: false },
      } });
      if (falha) setErro(falha);
      else concluir();
    } catch {
      setErro("Selecione novamente os arquivos do modelo 3D antes de salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return <section className={css.section} aria-labelledby="produto-form">
    <h2 ref={titulo} tabIndex={-1} id="produto-form">{produto ? "Editar produto" : "Novo produto"}</h2>
    <form className={css.fields} onSubmit={salvar}>
      <label>Nome do produto
        <input required value={nome} maxLength={100} onChange={(evento) => setNome(evento.target.value)} />
      </label>
      <label>Descrição
        <textarea required name="descricao" rows={3} maxLength={1000} defaultValue={produto?.descricao} />
      </label>
      <label>Preço (R$)
        <input required name="preco" type="number" min="0" step="0.01"
          defaultValue={produto && (produto.precoCentavos / 100).toFixed(2)} />
      </label>
      <label>Categoria
        <select name="categoria" required defaultValue={categoriaInicial}>
          <option value="" disabled>Selecione uma categoria</option>
          {categorias.map((categoria) => <option key={categoria.id} value={categoria.slug}>{categoria.nome}</option>)}
        </select>
      </label>
      <label>Foto de capa
        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" required={!foto?.url} onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          if (arquivo) setFoto({ url: carregarImagem(arquivo), descricao: nome || "Foto de capa", ilustrativa: false });
        }} />
      </label>
      {foto?.url && <Image className={css.thumbnail} unoptimized src={foto.url} alt={foto.descricao || "Foto de capa"}
        width={112} height={84} />}
      <fieldset>
        <legend>Medidas físicas</legend>
        <div className={css.measures}>{camposMedida.map(([eixo, rotulo]) =>
          <label key={eixo}>{rotulo}<input type="number" required min="0.01" step="any" value={dimensoes[eixo] || ""}
            onChange={(evento) => setDimensoes({ ...dimensoes, [eixo]: Number(evento.target.value) })} /></label>)}</div>
      </fieldset>
      <section aria-labelledby="produto-modelo">
        <h3 id="produto-modelo">Modelo 3D</h3>
        <div data-slot="editor-modelo-3d">{EditorModelo3D &&
          <EditorModelo3D restauranteSlug={restauranteSlug} produtoSlug={produtoSlug}
            dimensoes={dimensoes} valor={modelo} onChange={setModelo} />}
        </div>
      </section>
      <div className={css.actions}>
        <button className={css.button} disabled={salvando}>{salvando ? "Salvando…" : "Salvar produto"}</button>
        <button type="button" className={css.secondary} disabled={salvando} onClick={concluir}>Fechar formulário</button>
      </div>
      {erro && <p role="alert" className={css.error}>{erro}</p>}
    </form>
  </section>;
}

/** Lista os produtos e abre o cadastro para inclusão ou edição. */
export function ProdutosView({ EditorModelo3D }: PropsProdutos) {
  const { dados, editar } = usePainel();
  const [selecionado, setSelecionado] = useState<string>();
  const [adicionando, setAdicionando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean }>();
  const produto = dados.produtos.find(({ id }) => id === selecionado);

  /** Fecha o formulário ativo. */
  function fechar() {
    setSelecionado(undefined);
    setAdicionando(false);
  }

  return <div className={css.grid}>
    <section className={css.section} aria-labelledby="produtos-lista">
      <h2 id="produtos-lista">Produtos</h2>
      <button className={css.button} disabled={dados.categorias.length === 0}
        onClick={() => { setSelecionado(undefined); setAdicionando(true); setMensagem(undefined); }}>Novo produto</button>
      {dados.categorias.length === 0 && <p>Crie uma categoria antes de cadastrar produtos.</p>}
      {dados.produtos.length === 0 && <p>Nenhum produto cadastrado.</p>}
      <ul className={css.rows}>{dados.produtos.map((item) =>
        <li key={item.id} className={css.row}>
          <div><strong>{item.nome}</strong><p>{formatarPreco(item.precoCentavos)}</p></div>
          <div className={css.actions}>
            <button className={css.secondary} aria-label={`Editar ${item.nome}`} onClick={() => {
              setAdicionando(false);
              setSelecionado(item.id);
              setMensagem(undefined);
            }}>Editar</button>
            <button className={css.danger} aria-label={`Excluir ${item.nome}`} onClick={() => {
              const erro = editar({ tipo: "excluir-produto", id: item.id });
              setMensagem({ texto: erro ?? "Produto excluído.", erro: Boolean(erro) });
              if (!erro && selecionado === item.id) fechar();
            }}>Excluir</button>
          </div>
        </li>)}</ul>
      {mensagem && <p role={mensagem.erro ? "alert" : "status"}>{mensagem.texto}</p>}
    </section>
    {(produto || adicionando) && <FormularioProduto key={produto?.id ?? "novo"} produto={produto}
      categorias={dados.categorias} EditorModelo3D={EditorModelo3D} concluir={fechar} />}
  </div>;
}
