"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ComponentType, type FormEvent } from "react";
import type { Categoria } from "@/features/cardapio/models/categoria";
import { formatarPreco } from "@/features/cardapio/models/preco";
import { TEXTO_VALIDACAO_ESCALA } from "@/features/cardapio/models/produto";
import { consultarArquivo } from "@/features/admin-modelo-3d/services/arquivos-sessao";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";
import { slugDoNome, type ProdutoPainel } from "../models/painel";
import { usePainel } from "../view-models/painel-store";
import { classesPainel } from "./classes-painel";

/** Contrato do editor encaixado na seção de modelo 3D. */
export type PropsEditorModeloPainel = {
  /** Restaurante do produto em edição. */
  restauranteSlug: string;
  /** Medidas exibidas no formulário, com zero para campos ainda vazios. */
  dimensoes: DimensoesFisicas;
  /** Slug da ficha do produto para o QR de teste no celular. */
  produtoSlug?: string;
  /** Capa usada na prévia do modelo. */
  posterUrl?: string;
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
  /** Atualiza a lista após o servidor confirmar a gravação. */
  salvo: () => void;
};

const camposMedida = [
  ["larguraCm", "Largura (cm)"], ["profundidadeCm", "Profundidade (cm)"], ["alturaCm", "Altura (cm)"],
] as const;
const medidasVazias: DimensoesFisicas = { larguraCm: 0, profundidadeCm: 0, alturaCm: 0 };

/** Exibe e edita um produto, mantendo o rascunho do modelo 3D junto ao formulário. */
function FormularioProduto({ produto, categorias, concluir, salvo, EditorModelo3D }: PropsFormulario) {
  const { dados, editar, carregarImagem, salvando } = usePainel();
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [dimensoes, setDimensoes] = useState(produto?.dimensoes ?? medidasVazias);
  const [foto, setFoto] = useState(produto?.foto);
  const [arquivoFoto, setArquivoFoto] = useState<File>();
  const [modelo, setModelo] = useState(produto?.modelo);
  const [erro, setErro] = useState<string>();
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
    const glb = consultarArquivo(restauranteSlug, modelo?.glbUrl)?.arquivo;
    const usdz = consultarArquivo(restauranteSlug, modelo?.usdzUrl)?.arquivo;
    if (modelo && ((!glb && modelo.glbUrl.startsWith("blob:")) || (!usdz && modelo.usdzUrl?.startsWith("blob:")))) {
      setErro("Selecione novamente os arquivos do modelo 3D antes de salvar.");
      return;
    }
    const falha = await editar({ tipo: "produto", id: produto?.id, foto: arquivoFoto,
      modelo: modelo ? {
        presente: true, glb, usdz, manterUsdz: Boolean(modelo.usdzUrl && !usdz),
        arHabilitado: modelo.arHabilitado, confirmarAparelho: modelo.validacaoEscala === "validada-aparelho",
      } : produto?.modelo ? { presente: false } : undefined,
      valor: {
        restauranteSlug, slug: produtoSlug ?? "", nome, descricao: String(campos.get("descricao")), precoCentavos,
        categoriaSlug: String(campos.get("categoria")), dimensoes,
        foto: produto?.foto ?? { url: "", descricao: "", ilustrativa: false },
      },
    });
    if (falha) setErro(falha);
    else salvo();
  }

  return <section className={classesPainel.secao} aria-labelledby="produto-form">
    <h2 className={classesPainel.subtitulo} ref={titulo} tabIndex={-1} id="produto-form">{produto ? "Editar produto" : "Novo produto"}</h2>
    <form className={classesPainel.formulario} onSubmit={salvar}>
      <label className={classesPainel.rotulo}>Nome do produto
        <input className={classesPainel.campo} required value={nome} maxLength={100} onChange={(evento) => setNome(evento.target.value)} />
      </label>
      <label className={classesPainel.rotulo}>Descrição
        <textarea className={classesPainel.campo} required name="descricao" rows={3} maxLength={1000} defaultValue={produto?.descricao} />
      </label>
      <label className={classesPainel.rotulo}>Preço (R$)
        <input className={classesPainel.campo} required name="preco" type="number" min="0" step="0.01"
          defaultValue={produto && (produto.precoCentavos / 100).toFixed(2)} />
      </label>
      <label className={classesPainel.rotulo}>Categoria
        <select className={classesPainel.campo} name="categoria" required defaultValue={categoriaInicial}>
          <option value="" disabled>Selecione uma categoria</option>
          {categorias.map((categoria) => <option key={categoria.id} value={categoria.slug}>{categoria.nome}</option>)}
        </select>
      </label>
      <label className={classesPainel.rotulo}>Foto de capa
        <input className={classesPainel.arquivo} type="file" accept="image/png,image/jpeg,image/webp" required={!foto?.url} onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          if (arquivo) {
            setArquivoFoto(arquivo);
            setFoto({ url: carregarImagem(arquivo), descricao: nome || "Foto de capa", ilustrativa: false });
          }
        }} />
      </label>
      {foto?.url && <Image className={classesPainel.miniatura} unoptimized src={foto.url} alt={foto.descricao || "Foto de capa"}
        width={112} height={84} />}
      <fieldset>
        <legend>Medidas físicas</legend>
        <div className="mt-1 grid grid-cols-1 gap-3 min-[38rem]:grid-cols-3">{camposMedida.map(([eixo, rotulo]) =>
          <label className={classesPainel.rotulo} key={eixo}>{rotulo}<input className={classesPainel.campo} type="number" required min="0.01" step="any" value={dimensoes[eixo] || ""}
            onChange={(evento) => setDimensoes({ ...dimensoes, [eixo]: Number(evento.target.value) })} /></label>)}</div>
      </fieldset>
      <section aria-labelledby="produto-modelo">
        <h3 id="produto-modelo">Modelo 3D</h3>
        <div data-slot="editor-modelo-3d">{EditorModelo3D &&
          <EditorModelo3D restauranteSlug={restauranteSlug} produtoSlug={produtoSlug} posterUrl={foto?.url}
            dimensoes={dimensoes} valor={modelo} onChange={setModelo} />}
        </div>
      </section>
      <div className={classesPainel.acoes}>
        <button className={classesPainel.botao} disabled={salvando}>{salvando ? "Salvando…" : "Salvar produto"}</button>
        <button type="button" className={classesPainel.secundario} disabled={salvando} onClick={concluir}>Fechar formulário</button>
      </div>
      {erro && <p role="alert" className={classesPainel.erro}>{erro}</p>}
    </form>
  </section>;
}

/** Lista os produtos e abre o cadastro para inclusão ou edição. */
export function ProdutosView({ EditorModelo3D }: PropsProdutos) {
  const { dados, editar, salvando } = usePainel();
  const [selecionado, setSelecionado] = useState<string>();
  const [adicionando, setAdicionando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean }>();
  const produto = dados.produtos.find(({ id }) => id === selecionado);

  /** Fecha o formulário ativo. */
  function fechar() {
    setSelecionado(undefined);
    setAdicionando(false);
  }

  return <div className={classesPainel.colunas}>
    <section className={classesPainel.secao} aria-labelledby="produtos-lista">
      <h2 className={classesPainel.subtitulo} id="produtos-lista">Produtos</h2>
      <button className={classesPainel.botao} disabled={dados.categorias.length === 0}
        onClick={() => { setSelecionado(undefined); setAdicionando(true); setMensagem(undefined); }}>Novo produto</button>
      {dados.categorias.length === 0 && <p>Crie uma categoria antes de cadastrar produtos.</p>}
      {dados.produtos.length === 0 && <p>Nenhum produto cadastrado.</p>}
      <ul className={classesPainel.lista}>{dados.produtos.map((item) =>
        <li key={item.id} className={classesPainel.linha}>
          <div><strong>{item.nome}</strong><p>{formatarPreco(item.precoCentavos)}</p>
            {item.modelo && <p className={classesPainel.mensagem}>{TEXTO_VALIDACAO_ESCALA[item.modelo.validacaoEscala]}</p>}
          </div>
          <div className={classesPainel.acoes}>
            <button className={classesPainel.secundario} aria-label={`Editar ${item.nome}`} onClick={() => {
              setAdicionando(false);
              setSelecionado(item.id);
              setMensagem(undefined);
            }}>Editar</button>
            <button className={classesPainel.excluir} aria-label={`Excluir ${item.nome}`} disabled={salvando} onClick={async () => {
              if (!window.confirm(`Excluir o produto “${item.nome}”?`)) return;
              const erro = await editar({ tipo: "excluir-produto", id: item.id });
              setMensagem({ texto: erro ?? "Produto excluído.", erro: Boolean(erro) });
              if (!erro && selecionado === item.id) fechar();
            }}>Excluir</button>
          </div>
        </li>)}</ul>
      {mensagem && <p role={mensagem.erro ? "alert" : "status"}>{mensagem.texto}</p>}
    </section>
    {(produto || adicionando) && <FormularioProduto key={produto?.id ?? "novo"} produto={produto}
      categorias={dados.categorias} EditorModelo3D={EditorModelo3D} concluir={fechar}
      salvo={() => { fechar(); setMensagem({ texto: "Produto salvo." }); }} />}
  </div>;
}
