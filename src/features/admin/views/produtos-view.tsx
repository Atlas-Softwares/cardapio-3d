"use client";

// Produtos do painel (Figma 10:28 e 10:193; docs/DESIGN.md, seção 7): lista com a
// situação de cada prato e o cadastro em etapas (Foto e dados → Medidas do prato →
// Modelo 3D → Testar no celular), com confirmação antes de excluir.
import { ArrowLeft, ArrowRight, Ban, Camera, Check, Plus, Smartphone, Star, Trash2, TriangleAlert } from "lucide-react";
import { idiomasAtivos, type Traducoes } from "@/features/idiomas/models/idiomas";
import { CamposTraducao } from "@/features/idiomas/views/campos-traducao";
import Image from "next/image";
import { useCallback, useDeferredValue, useEffect, useRef, useState, ViewTransition, type ComponentType, type FormEvent } from "react";

import { consultarArquivo } from "@/features/admin-modelo-3d/services/arquivos-sessao";
import { ALERGENOS, DIETAS, ROTULO_ALERGENO, ROTULO_DIETA, opcoesAlimentares } from "@/features/cardapio/models/alimentacao";
import type { Categoria } from "@/features/cardapio/models/categoria";
import { LIMITE_DESTAQUES, TEXTO_ESGOTADO } from "@/features/cardapio/models/disponibilidade";
import { formatarPreco } from "@/features/cardapio/models/preco";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";

import { slugDoNome, type ProdutoPainel } from "../models/painel";
import { avisoDeDivergencia, resumoDasSituacoes, situacaoDoProduto } from "../models/situacao-produto";
import { DialogoConfirmacao, useConfirmacao } from "../view-models/use-confirmacao";
import { usePainel } from "../view-models/painel-store";
import type { RascunhoProduto } from "../view-models/use-rascunho-produto";
import { classesPainel } from "./classes-painel";
import { SeloSituacao } from "./selo-situacao";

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
  /** Volta à etapa das medidas ("Corrigir as medidas"). */
  aoCorrigirMedidas?: () => void;
  /** Recebe as medidas do prato depois de calibrar o modelo escaneado. */
  aoCalibrar?: (dimensoes: DimensoesFisicas) => void;
  /** Nome do prato, mostrado no guia de escaneamento. */
  nomeProduto?: string;
};

/** Contrato da etapa 4, "Testar no celular". */
export type PropsTesteModeloPainel = Omit<PropsEditorModeloPainel, "posterUrl" | "aoCorrigirMedidas" | "aoCalibrar" | "nomeProduto"> & {
  /** Se o produto já foi salvo (só então a página pública existe). */
  publicado: boolean;
};

/** Entradas de composição da tela de produtos. */
type PropsProdutos = {
  /** Proteção de alterações ainda não gravadas na ficha. */
  rascunho: RascunhoProduto;
  /** Editor opcional a ser montado no slot 3D (etapa 3). */
  EditorModelo3D?: ComponentType<PropsEditorModeloPainel>;
  /** Teste no celular opcional, montado na etapa 4. */
  TesteModelo3D?: ComponentType<PropsTesteModeloPainel>;
};

/** Dados usados para preencher o formulário de inclusão ou edição. */
type PropsFormulario = PropsProdutos & {
  /** Produto existente, quando selecionado na lista. */
  produto?: ProdutoPainel;
  /** Categorias do restaurante ativo. */
  categorias: Categoria[];
  /** Fecha o formulário depois de gravar ou cancelar. */
  concluir: () => void;
  /** Avisa que o servidor confirmou a gravação; com slug, o produto deve reabrir na etapa 4. */
  salvo: (testarSlug?: string) => void;
  /** Etapa aberta ao montar (3 = "Testar no celular", logo depois de salvar). */
  etapaInicial?: number;
  /** Mensagem mostrada no topo do formulário (ex.: "Produto salvo."). */
  aviso?: string;
};

const camposMedida = [
  ["larguraCm", "Largura do prato (cm)"],
  ["profundidadeCm", "Profundidade (cm)"],
  ["alturaCm", "Altura (cm)"],
] as const;
const medidasVazias: DimensoesFisicas = { larguraCm: 0, profundidadeCm: 0, alturaCm: 0 };

/** As 4 etapas do cadastro, cada uma um painel do formulário. */
const ETAPAS = ["Foto e dados", "Medidas do prato", "Modelo 3D", "Testar no celular"] as const;

/** Mensagem dos campos de medida vazios ou com zero (DESIGN.md, seção 7). */
const ERRO_MEDIDA = "Digite um número maior que zero.";

/** Campo de formulário que pode ser validado. */
type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Primeiro campo inválido dentro de um painel, ou null. */
function primeiroInvalido(painel: HTMLElement | null): Campo | null {
  if (!painel) return null;
  const campos = painel.querySelectorAll<Campo>("input, select, textarea");
  return Array.from(campos).find((campo) => !campo.checkValidity()) ?? null;
}

/** Props do indicador de etapas. */
type PropsIndicadorEtapas = {
  /** Etapa aberta (0 a 3). */
  atual: number;
  /** Se o produto já foi testado no celular (etapa 4 feita). */
  testado: boolean;
  /** Vai para uma etapa. */
  irPara: (etapa: number) => void;
};

/**
 * Indicador "1 Foto e dados · 2 Medidas do prato · 3 Modelo 3D · 4 Testar no celular".
 * As feitas ganham ✓ preenchido; a atual, aro na cor do painel. A etapa 4 só fica feita
 * com o teste físico confirmado ("Sim, bateu"), não por ter passado por ela.
 */
function IndicadorEtapas({ atual, testado, irPara }: PropsIndicadorEtapas) {
  return (
    <ol aria-label="Etapas do produto" className="grid grid-cols-2 gap-x-2 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-5">
      {ETAPAS.map((rotulo, indice) => {
        const feita = indice === 3 ? testado : indice < atual;
        const marca = (
          <span
            aria-hidden="true"
            className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-semibold ${
              feita
                ? "border-marca-primaria bg-marca-primaria text-marca-sobre-primaria"
                : indice === atual
                  ? "border-marca-primaria text-marca-primaria"
                  : "border-marca-borda-campo text-marca-texto-suave"
            }`}
          >
            {feita ? <Check className="size-4" /> : indice + 1}
          </span>
        );
        const texto = `${rotulo}${feita ? " (feita)" : ""}`;
        return (
          <li key={rotulo}>
            <button
              type="button"
              onClick={() => irPara(indice)}
              aria-current={indice === atual ? "step" : undefined}
              aria-label={texto}
              className="inline-flex min-h-toque cursor-pointer items-center gap-2 rounded-full pr-2 text-left aria-[current=step]:font-semibold"
            >
              {marca}
              {rotulo}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Exibe e edita um produto em etapas, mantendo o rascunho do modelo 3D junto ao formulário. */
function FormularioProduto({ produto, categorias, concluir, salvo, EditorModelo3D, TesteModelo3D, etapaInicial = 0, aviso, rascunho }: PropsFormulario) {
  const { dados, editar, carregarImagem, salvando } = usePainel();
  // Traduções do nome e da descrição; as de idiomas desligados ficam guardadas como estão.
  const [traducoes, setTraducoes] = useState<Traducoes>(produto?.traducoes ?? {});
  // Sem idiomas ativos (MVP só em português) os campos somem e as traduções salvas não são enviadas nem apagadas.
  const habilitados = idiomasAtivos(dados.restaurante.idiomas);
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [dimensoes, setDimensoes] = useState(produto?.dimensoes ?? medidasVazias);
  const [foto, setFoto] = useState(produto?.foto);
  const [arquivoFoto, setArquivoFoto] = useState<File>();
  /** Usa a foto escolhida na galeria ou tirada na hora como capa (com prévia). */
  function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    setArquivoFoto(arquivo);
    setFoto({ url: carregarImagem(arquivo), descricao: nome || "Foto de capa", ilustrativa: false });
  }
  const [modelo, setModelo] = useState(produto?.modelo);
  const [erro, setErro] = useState<string>();
  const [etapa, setEtapa] = useState(etapaInicial);
  const [editorVisitado, setEditorVisitado] = useState(etapaInicial === 2);
  const { marcarAlterado } = rascunho;
  /** Registra mudanças do editor que não passam pelos campos HTML da ficha. */
  const alterarModelo = useCallback((novo?: Modelo3D) => {
    marcarAlterado();
    setModelo(novo);
  }, [marcarAlterado]);
  const formulario = useRef<HTMLFormElement>(null);
  const testarDepois = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const tituloEtapa = useRef<HTMLElement>(null);
  const paineis = useRef<(HTMLFieldSetElement | null)[]>([]);
  const invalido = useRef<Campo | null>(null);
  const primeiraRenderizacao = useRef(true);
  const categoriaInicial = produto?.categoriaSlug ?? "";
  const restauranteSlug = dados.restaurante.slug;
  const produtoSlug = produto?.slug ?? (slugDoNome(nome) || undefined);
  const erroNome = /^(Informe nome e descrição|Já existe um cadastro)/.test(erro ?? "");
  const erroDescricao = erro?.startsWith("Informe nome e descrição");
  const erroPreco = erro === "Preço inválido.";
  const erroCategoria = /^(Selecione uma categoria|Categoria não encontrada)/.test(erro ?? "");
  const erroFoto = erro === "Selecione uma foto de capa.";
  const erroMedidas = /^(Informe as três medidas|Cadastre as medidas)/.test(erro ?? "");

  useEffect(() => {
    titulo.current?.focus();
  }, []);

  // Ao trocar de etapa: mostra o erro do campo que barrou o avanço ou leva o foco ao título da etapa.
  useEffect(() => {
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false;
      return;
    }
    if (invalido.current) {
      invalido.current.reportValidity();
      invalido.current = null;
    } else tituloEtapa.current?.focus();
  }, [etapa]);

  /**
   * Vai para outra etapa. Para frente, confere os campos das etapas do caminho e
   * para na primeira com problema, mostrando a mensagem do campo.
   */
  function irPara(destino: number) {
    for (let indice = etapa; indice < destino; indice += 1) {
      const campo = primeiroInvalido(paineis.current[indice]);
      if (campo) {
        if (indice === etapa) campo.reportValidity();
        else {
          invalido.current = campo;
          setEtapa(indice);
        }
        return;
      }
    }
    if (destino === 2) setEditorVisitado(true);
    setEtapa(destino);
  }

  /** Valida e grava os campos do produto e o estado retornado pelo editor 3D. */
  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const testar = testarDepois.current;
    testarDepois.current = false;
    if (salvando) return;
    setErro(undefined);
    // Enter na primeira etapa avança, como "Continuar".
    if (etapa === 0) return irPara(1);
    // Validação manual (noValidate): campos de etapas escondidas não recebem foco.
    for (let indice = 0; indice < ETAPAS.length; indice += 1) {
      const campo = primeiroInvalido(paineis.current[indice]);
      if (campo) {
        if (indice === etapa) campo.reportValidity();
        else {
          invalido.current = campo;
          setEtapa(indice);
        }
        return;
      }
    }
    const campos = new FormData(evento.currentTarget);
    const precoCentavos = Math.round(Number(campos.get("preco")) * 100);
    const glb = consultarArquivo(restauranteSlug, modelo?.glbUrl)?.arquivo;
    const usdz = consultarArquivo(restauranteSlug, modelo?.usdzUrl)?.arquivo;
    if (modelo && ((!glb && modelo.glbUrl.startsWith("blob:")) || (!usdz && modelo.usdzUrl?.startsWith("blob:")))) {
      setErro("Selecione novamente os arquivos do modelo 3D antes de salvar.");
      return;
    }
    const falha = await editar({
      tipo: "produto",
      id: produto?.id,
      foto: arquivoFoto,
      modelo: modelo
        ? {
            presente: true,
            glb,
            usdz,
            manterUsdz: Boolean(modelo.usdzUrl && !usdz),
            arHabilitado: modelo.arHabilitado,
            confirmarAparelho: modelo.validacaoEscala === "validada-aparelho",
          }
        : produto?.modelo
          ? { presente: false }
          : undefined,
      valor: {
        restauranteSlug,
        slug: produtoSlug ?? "",
        nome,
        descricao: String(campos.get("descricao")),
        dietas: opcoesAlimentares(DIETAS, campos.getAll("dietas")),
        alergenos: opcoesAlimentares(ALERGENOS, campos.getAll("alergenos")),
        // Sem idioma ligado, nada é enviado e as traduções gravadas ficam como estão.
        ...(habilitados.length > 0 ? { traducoes } : {}),
        precoCentavos,
        categoriaSlug: String(campos.get("categoria")),
        dimensoes,
        foto: produto?.foto ?? { url: "", descricao: "", ilustrativa: false },
      },
    });
    if (falha) {
      setErro(falha);
      if (/^(Informe nome e descrição|Já existe um cadastro|Preço inválido|Selecione (?:uma categoria|uma foto|dietas|apenas as opções)|Categoria não encontrada|A tradução|Traduções)/.test(falha)) setEtapa(0);
      else if (/^(Informe as três medidas|Cadastre as medidas)/.test(falha)) setEtapa(1);
    }
    else salvo(testar ? produtoSlug : undefined);
  }

  return (
    <section className="grid gap-6" aria-labelledby="produto-form">
      <button type="button" onClick={concluir} aria-label="Voltar aos produtos"
        className="-ml-2 inline-flex min-h-toque w-fit cursor-pointer items-center gap-2 rounded-full px-2 font-semibold">
        <ArrowLeft aria-hidden="true" className="size-5 text-marca-foco" />
        Produtos
      </button>
      <h2 className={`${classesPainel.titulo} outline-none`} ref={titulo} tabIndex={-1} id="produto-form">
        {produto ? produto.nome : "Novo produto"}
      </h2>
      <IndicadorEtapas atual={etapa} testado={modelo?.validacaoEscala === "validada-aparelho"} irPara={irPara} />

      {aviso && <p role="status" className={classesPainel.mensagem}>{aviso}</p>}

      <form ref={formulario} className="grid grid-cols-1 gap-5" onSubmit={salvar} onChangeCapture={marcarAlterado} noValidate>
        <fieldset ref={(elemento) => { paineis.current[0] = elemento; }} hidden={etapa !== 0} className={`${classesPainel.secao} ${classesPainel.formulario}`}>
          <legend className="sr-only">Foto e dados</legend>
          {etapa === 0 && <h3 ref={(elemento) => { tituloEtapa.current = elemento; }} tabIndex={-1} className={`${classesPainel.subtitulo} mb-0 outline-none`}>Foto e dados</h3>}
          <label className={classesPainel.rotulo}>Nome do produto
            <input className={classesPainel.campo} required value={nome} maxLength={100} onChange={(evento) => setNome(evento.target.value)}
              aria-invalid={erroNome || undefined} aria-describedby={erroNome ? "produto-erro" : undefined} />
          </label>
          <label className={classesPainel.rotulo}>Descrição
            <textarea className={classesPainel.campo} required name="descricao" rows={3} maxLength={1000} defaultValue={produto?.descricao}
              aria-invalid={erroDescricao || undefined} aria-describedby={erroDescricao ? "produto-erro" : undefined} />
          </label>
          <CamposTraducao habilitados={habilitados} valor={traducoes} onChange={setTraducoes} prefixo="produto"
            limiteNome={100} limiteDescricao={1000} classes={classesPainel} />
          {/* DECISÃO: declarações do produto ficam em Foto e dados, junto da descrição. */}
          <div className="grid gap-3 min-[38rem]:grid-cols-2">
            <fieldset className="min-w-0 rounded-controle border border-marca-borda px-3 pb-2">
              <legend className="px-1 text-sm font-semibold">Dietas</legend>
              {DIETAS.map((dieta) => (
                <label key={dieta} className="flex min-h-toque cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" name="dietas" value={dieta} defaultChecked={produto?.dietas?.includes(dieta)}
                    className="size-4 shrink-0 accent-marca-primaria" />
                  {ROTULO_DIETA[dieta]}
                </label>
              ))}
            </fieldset>
            <fieldset className="min-w-0 rounded-controle border border-marca-borda px-3 pb-2">
              <legend className="px-1 text-sm font-semibold">Contém</legend>
              <div className="grid grid-cols-2 gap-x-2">
                {ALERGENOS.map((alergeno) => (
                  <label key={alergeno} className="flex min-h-toque cursor-pointer items-center gap-2 text-sm wrap-anywhere">
                    <input type="checkbox" name="alergenos" value={alergeno} defaultChecked={produto?.alergenos?.includes(alergeno)}
                      className="size-4 shrink-0 accent-marca-primaria" />
                    {ROTULO_ALERGENO[alergeno]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="grid gap-4 min-[38rem]:grid-cols-2">
            <label className={classesPainel.rotulo}>Preço (R$)
              <input className={classesPainel.campo} required name="preco" type="number" min="0" step="0.01"
                defaultValue={produto && (produto.precoCentavos / 100).toFixed(2)}
                aria-invalid={erroPreco || undefined} aria-describedby={erroPreco ? "produto-erro" : undefined} />
            </label>
            <label className={classesPainel.rotulo}>Categoria
              <select className={classesPainel.campo} name="categoria" required defaultValue={categoriaInicial}
                aria-invalid={erroCategoria || undefined} aria-describedby={erroCategoria ? "produto-erro" : undefined}>
                <option value="" disabled>Selecione uma categoria</option>
                {categorias.map((categoria) => <option key={categoria.id} value={categoria.slug}>{categoria.nome}</option>)}
              </select>
            </label>
          </div>
          <label className={classesPainel.rotulo}>Foto de capa
            <input className={classesPainel.arquivo} type="file" accept="image/png,image/jpeg,image/webp" required={!foto?.url}
              aria-invalid={erroFoto || undefined} aria-describedby={erroFoto ? "produto-erro" : undefined}
              onChange={(evento) => escolherFoto(evento.target.files?.[0])} />
          </label>
          {/* DECISÃO: no celular, um botão à parte abre direto a câmera traseira (capture); o campo
              acima continua abrindo a galeria e os arquivos, porque capture sozinho esconde a galeria no Android. */}
          <label className={`${classesPainel.secundario} cursor-pointer justify-self-start`}>
            <Camera aria-hidden="true" className="size-5" />
            Tirar foto agora
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only"
              onChange={(evento) => {
                escolherFoto(evento.target.files?.[0]);
                evento.target.value = "";
              }} />
          </label>
          {foto?.url && <Image className={classesPainel.miniatura} unoptimized src={foto.url} alt={foto.descricao || "Foto de capa"}
            width={112} height={84} />}
        </fieldset>

        <fieldset ref={(elemento) => { paineis.current[1] = elemento; }} hidden={etapa !== 1} className={`${classesPainel.secao} ${classesPainel.formulario}`}>
          <legend className="sr-only">Medidas do prato</legend>
          {etapa === 1 && <h3 ref={(elemento) => { tituloEtapa.current = elemento; }} tabIndex={-1} className={`${classesPainel.subtitulo} mb-0 outline-none`}>Medidas do prato</h3>}
          <p id="ajuda-medidas" className={classesPainel.mensagem}>
            Meça de uma borda à outra do prato. Sem modelo 3D, o prato fica no cardápio só com a foto.
          </p>
          <div className="grid grid-cols-1 gap-3 min-[38rem]:grid-cols-3">{camposMedida.map(([eixo, rotulo]) =>
            <label className={classesPainel.rotulo} key={eixo}>{rotulo}
              <input className={classesPainel.campo} type="number" required min="0.01" step="any"
                aria-invalid={erroMedidas || undefined} aria-describedby={erroMedidas ? "ajuda-medidas produto-erro" : "ajuda-medidas"}
                value={dimensoes[eixo] || ""}
                onInvalid={(evento) => evento.currentTarget.setCustomValidity(ERRO_MEDIDA)}
                onChange={(evento) => {
                  evento.currentTarget.setCustomValidity("");
                  setDimensoes({ ...dimensoes, [eixo]: Number(evento.target.value) });
                }} />
            </label>)}
          </div>
        </fieldset>

        {/* O editor 3D traz o próprio título "Modelo 3D": aqui não há outro (achado do teste 2). */}
        <fieldset ref={(elemento) => { paineis.current[2] = elemento; }} hidden={etapa !== 2} className="min-w-0">
          <legend className="sr-only">Modelo 3D</legend>
          {etapa === 2 && <p ref={(elemento) => { tituloEtapa.current = elemento; }} tabIndex={-1} className="sr-only">Etapa 3 de 4: modelo 3D</p>}
          <div data-slot="editor-modelo-3d">{editorVisitado && EditorModelo3D &&
            <EditorModelo3D restauranteSlug={restauranteSlug} produtoSlug={produtoSlug} posterUrl={foto?.url}
              dimensoes={dimensoes} valor={modelo} onChange={alterarModelo} aoCorrigirMedidas={() => irPara(1)}
              aoCalibrar={setDimensoes} nomeProduto={nome} />}
          </div>
        </fieldset>

        <fieldset ref={(elemento) => { paineis.current[3] = elemento; }} hidden={etapa !== 3} className="min-w-0">
          <legend className="sr-only">Testar no celular</legend>
          {etapa === 3 && <p ref={(elemento) => { tituloEtapa.current = elemento; }} tabIndex={-1} className="sr-only">Etapa 4 de 4: testar no celular</p>}
          {/* Montado só nesta etapa: o QR é gerado quando a pessoa chega ao teste. */}
          {etapa === 3 && TesteModelo3D && <TesteModelo3D restauranteSlug={restauranteSlug} produtoSlug={produtoSlug}
            publicado={Boolean(produto)} dimensoes={dimensoes} valor={modelo} onChange={alterarModelo} />}
        </fieldset>

        <div className={etapa >= 2 ? "grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between" : "flex flex-wrap items-center justify-between gap-3"}>
          {etapa > 0
            ? <button type="button" className={classesPainel.secundario} onClick={() => irPara(etapa - 1)}>
                <ArrowLeft aria-hidden="true" className="size-5 shrink-0" />
                {["", "Voltar aos dados", "Voltar às medidas", "Voltar ao modelo 3D"][etapa]}
              </button>
            : <button type="button" className={classesPainel.secundario} disabled={salvando} onClick={concluir}>Fechar formulário</button>}
          <div className={classesPainel.acoes}>
            {etapa > 0 && <button className={etapa === 3 ? classesPainel.botao : classesPainel.secundario} disabled={salvando}>
              {salvando ? "Salvando…" : "Salvar produto"}
            </button>}
            {etapa === 2 && <button type="button" className={classesPainel.botao} disabled={salvando} onClick={() => {
              testarDepois.current = true;
              formulario.current?.requestSubmit();
            }}>
              <Smartphone aria-hidden="true" className="size-5 shrink-0" />
              Salvar e testar no celular
            </button>}
            {etapa < 2 && <button type="button" className={classesPainel.botao} onClick={() => irPara(etapa + 1)}>
              {etapa === 0 ? "Continuar: medidas" : "Continuar: modelo 3D"}
              <ArrowRight aria-hidden="true" className="size-5" />
            </button>}
          </div>
        </div>
        <p id="produto-erro" role="alert" className={erro ? classesPainel.erro : "sr-only"}>{erro}</p>
      </form>
    </section>
  );
}

/** Botão ligado (aria-pressed): borda e texto na cor principal do painel. */
const classeAlternar = "aria-pressed:border-marca-primaria aria-pressed:bg-marca-superficie-2 aria-pressed:text-marca-primaria";

/** Lista os produtos com a situação e abre o cadastro para inclusão ou edição. */
export function ProdutosView({ EditorModelo3D, TesteModelo3D, rascunho, produtoInicial }: PropsProdutos & {
  /** Slug do produto a abrir na etapa do modelo 3D (link do QR "Escanear com o celular"). */
  produtoInicial?: string;
}) {
  const { dados, editar, salvando } = usePainel();
  // A atualização visual pode ser interrompida. Os dados e as operações continuam usando o cadastro atual.
  const linhas = useDeferredValue(dados.produtos);
  const produtosAtuais = new Set(dados.produtos.map(({ id }) => id));
  const [selecionado, setSelecionado] = useState<string>();
  const [adicionando, setAdicionando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean }>();
  // Produto salvo por "Salvar e testar no celular": reabre na etapa 4 com a versão do servidor.
  const [testar, setTestar] = useState<{ slug: string; vez: number }>();
  // Produto pedido pelo link; vale só até a ficha ser fechada.
  const [pedidoPeloLink, setPedidoPeloLink] = useState(produtoInicial);
  const { pedido, solicitado, confirmar, responder } = useConfirmacao();
  const produto = dados.produtos.find(({ id }) => id === selecionado) ??
    (testar ? dados.produtos.find(({ slug }) => slug === testar.slug) : undefined) ??
    (pedidoPeloLink ? dados.produtos.find(({ slug }) => slug === pedidoPeloLink) : undefined);
  const abrindoTeste = Boolean(testar && produto?.slug === testar.slug);
  const abrindoPeloLink = Boolean(!abrindoTeste && !selecionado && pedidoPeloLink && produto?.slug === pedidoPeloLink);
  const resumo = resumoDasSituacoes(dados.produtos);
  const totalDestaques = dados.produtos.filter(({ destaque }) => destaque).length;
  const nomeCategoria = new Map(dados.categorias.map(({ slug, nome }) => [slug, nome]));
  const tituloLista = useRef<HTMLHeadingElement>(null);
  const voltarFoco = useRef(false);
  const formularioAberto = Boolean(produto || adicionando);

  useEffect(() => {
    if (!formularioAberto && voltarFoco.current) {
      tituloLista.current?.focus();
      voltarFoco.current = false;
    }
  }, [formularioAberto]);

  /** Fecha o formulário ativo. */
  function fechar() {
    rascunho.limparRascunho();
    voltarFoco.current = formularioAberto;
    setSelecionado(undefined);
    setAdicionando(false);
    setTestar(undefined);
    if (pedidoPeloLink) {
      setPedidoPeloLink(undefined);
      // DECISÃO: tira o ?produto= do endereço, para recarregar a página não reabrir a ficha.
      const url = new URL(window.location.href);
      url.searchParams.delete("produto");
      window.history.replaceState(window.history.state, "", url);
    }
  }

  /** Depois de gravar: fecha o formulário ou reabre o produto salvo no teste do celular. */
  function salvo(testarSlug?: string) {
    fechar();
    setMensagem({ texto: "Produto salvo." });
    // A chave muda a cada gravação, para o formulário recomeçar com o que o servidor guardou.
    if (testarSlug) setTestar((anterior) => ({ slug: testarSlug, vez: (anterior?.vez ?? 0) + 1 }));
  }

  /** Pede confirmação e exclui o produto. */
  async function excluir(item: ProdutoPainel) {
    const confirmado = await confirmar({
      titulo: `Excluir “${item.nome}”?`,
      texto: "Ele sai do cardápio na hora, junto com a foto e o modelo 3D. Não dá para desfazer.",
      confirmar: "Excluir prato",
    });
    if (!confirmado) return;
    const erro = await editar({ tipo: "excluir-produto", id: item.id });
    setMensagem({ texto: erro ?? "Produto excluído.", erro: Boolean(erro) });
    if (!erro) tituloLista.current?.focus();
    if (!erro && selecionado === item.id) fechar();
  }

  /** Pede confirmação e marca o prato como esgotado só hoje, ou o devolve ao cardápio. */
  async function alternarEsgotado(item: ProdutoPainel) {
    const esgotado = !item.esgotadoHoje;
    const confirmado = await confirmar(esgotado ? {
      titulo: `Marcar “${item.nome}” como esgotado hoje?`,
      texto: "No cardápio ele aparece como esgotado, no fim da categoria. Amanhã volta sozinho.",
      confirmar: "Marcar esgotado", tom: "neutro",
    } : {
      titulo: `“${item.nome}” voltou hoje?`,
      texto: "Ele sai do fim da categoria e volta a aparecer como disponível no cardápio.",
      confirmar: "Disponível de novo", tom: "neutro",
    });
    if (!confirmado) return;
    const erro = await editar({ tipo: "esgotado", id: item.id, esgotado });
    setMensagem({
      texto: erro ?? (esgotado ? `“${item.nome}” marcado como esgotado hoje.` : `“${item.nome}” disponível de novo.`),
      erro: Boolean(erro),
    });
  }

  /** Pede confirmação e coloca ou tira o prato da seção "Destaques" do cardápio. */
  async function alternarDestaque(item: ProdutoPainel) {
    const destaque = !item.destaque;
    const confirmado = await confirmar(destaque ? {
      titulo: `Destacar “${item.nome}”?`,
      texto: `Ele aparece na seção Destaques, no topo do cardápio. Cabem até ${LIMITE_DESTAQUES} pratos.`,
      confirmar: "Destacar", tom: "neutro",
    } : {
      titulo: `Tirar “${item.nome}” dos destaques?`,
      texto: "Ele continua na categoria dele, só sai da seção Destaques.",
      confirmar: "Tirar destaque", tom: "neutro",
    });
    if (!confirmado) return;
    const erro = await editar({ tipo: "destaque", id: item.id, destaque });
    setMensagem({
      texto: erro ?? (destaque ? `“${item.nome}” em destaque.` : `“${item.nome}” saiu dos destaques.`),
      erro: Boolean(erro),
    });
  }

  if (produto || adicionando) {
    return <FormularioProduto key={produto ? `${produto.id}:${abrindoTeste ? testar?.vez : 0}` : "novo"} produto={produto}
      categorias={dados.categorias} EditorModelo3D={EditorModelo3D} TesteModelo3D={TesteModelo3D} rascunho={rascunho}
      concluir={() => { if (rascunho.podeSair()) fechar(); }}
      etapaInicial={abrindoTeste ? 3 : abrindoPeloLink ? 2 : 0} aviso={abrindoTeste ? "Produto salvo. Agora teste no celular." : undefined}
      salvo={salvo} />;
  }

  return <section className="grid gap-6" aria-labelledby="produtos-lista">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 ref={tituloLista} tabIndex={-1} className={classesPainel.titulo} id="produtos-lista">Produtos</h2>
        {resumo && <p className="mt-1 text-marca-texto-suave">{resumo}</p>}
        <p className="mt-1 text-sm text-marca-texto-suave">Destaques: {totalDestaques} de {LIMITE_DESTAQUES}</p>
      </div>
      <button className={classesPainel.botao} disabled={dados.categorias.length === 0}
        onClick={() => { fechar(); setAdicionando(true); setMensagem(undefined); }}>
        <Plus aria-hidden="true" className="size-5" />
        Novo produto
      </button>
    </div>
    {dados.categorias.length === 0 && <p className={classesPainel.mensagem}>Crie uma categoria antes de cadastrar produtos.</p>}
    <p role="alert" className={mensagem?.erro ? classesPainel.erro : "sr-only"}>{mensagem?.erro ? mensagem.texto : ""}</p>
    <p role="status" className={mensagem && !mensagem.erro ? classesPainel.mensagem : "sr-only"}>{!mensagem?.erro ? mensagem?.texto : ""}</p>
    <div className={`${classesPainel.secao} py-2 sm:py-2`}>
      {linhas.length === 0 ? <p className="py-4">Nenhum produto cadastrado.</p> :
        <ul className={classesPainel.lista}>{linhas.map((item) =>
          <ViewTransition key={item.id} default="none" enter="linha-painel" exit="linha-painel">
          <li inert={!produtosAtuais.has(item.id)} className="movimento-aparecer grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 border-b border-marca-borda py-4 last:border-b-0 md:grid-cols-[3.5rem_minmax(0,1fr)_auto_auto]">
            {item.foto.url
              ? <Image className={`${classesPainel.miniatura} size-14 object-cover`} unoptimized src={item.foto.url} alt="" width={56} height={56} />
              : <span aria-hidden="true" className="size-14 rounded-controle bg-marca-superficie-2" />}
            <div className="min-w-0 wrap-anywhere">
              <p className="font-semibold">{item.nome}</p>
              <p className="text-sm text-marca-texto-suave">
                {[nomeCategoria.get(item.categoriaSlug), formatarPreco(item.precoCentavos),
                  item.esgotadoHoje && TEXTO_ESGOTADO, item.destaque && "Em destaque"].filter(Boolean).join(" · ")}
              </p>
              <AvisoDivergencia texto={avisoDeDivergencia(item)} />
              {item.modelo?.pratoDaFoto && (
                // ESCOPO §4: o 3D feito a partir de uma foto é uma aproximação (detalhes no editor).
                <p className="mt-1 flex items-start gap-1.5 text-sm text-marca-texto-suave">
                  <Camera aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>3D aproximado, criado a partir de uma foto</span>
                </p>
              )}
            </div>
            <div className="col-start-2 md:col-start-auto"><SeloSituacao situacao={situacaoDoProduto(item)} /></div>
            <div className={`${classesPainel.acoes} col-start-2 md:col-start-auto`}>
              <button className={classesPainel.secundario} aria-label={`Editar ${item.nome}`} onClick={() => {
                setAdicionando(false);
                setTestar(undefined);
                setSelecionado(item.id);
                setMensagem(undefined);
              }}>Editar</button>
              {/* Rótulo acessível começa pelo texto visível (WCAG 2.5.3); aria-pressed diz se está ligado. */}
              <button className={`${classesPainel.secundario} ${classeAlternar}`} aria-pressed={Boolean(item.esgotadoHoje)}
                aria-label={`${TEXTO_ESGOTADO}: ${item.nome}`} disabled={salvando} onClick={() => void alternarEsgotado(item)}>
                <Ban aria-hidden="true" className="size-5" />
                {TEXTO_ESGOTADO}
              </button>
              <button className={`${classesPainel.secundario} ${classeAlternar}`} aria-pressed={Boolean(item.destaque)}
                aria-label={`Destaque: ${item.nome}`} disabled={salvando} onClick={() => void alternarDestaque(item)}>
                <Star aria-hidden="true" className={`size-5 ${item.destaque ? "fill-current" : ""}`} />
                Destaque
              </button>
              <button className={`${classesPainel.excluir} px-3`} aria-label={`Excluir ${item.nome}`} disabled={salvando}
                onClick={() => void excluir(item)}>
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </div>
          </li></ViewTransition>)}</ul>}
    </div>
    {solicitado && <DialogoConfirmacao pedido={pedido} responder={responder} />}
  </section>;
}

/** Aviso da lista quando o arquivo 3D salvo diverge mais de 10% do cadastro (ícone + texto, nunca só cor). */
function AvisoDivergencia({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-status-atencao-texto">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{texto}</span>
    </p>
  );
}
