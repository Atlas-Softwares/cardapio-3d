"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import type { DadosPainel, UsuarioPainel } from "../models/painel";
import { aplicarEdicao, type EdicaoPainel } from "../services/edicoes-painel";
import { gravarStorePainel, lerStorePainel } from "../services/store-painel";

/** Dados e operações disponíveis às telas do painel. */
type StorePainel = {
  /** Estado do restaurante em edição. */
  dados: DadosPainel;
  /** Aplica uma edição e devolve a mensagem de erro ou uma confirmação vazia. */
  editar: (edicao: EdicaoPainel) => string | undefined;
  /** Cria uma URL de objeto durante a sessão. */
  carregarImagem: (arquivo: File) => string;
  /** Mantém no painel os arquivos do modelo antes de desmontar o editor. */
  reterModelo: (modelo: Modelo3D) => Promise<Modelo3D>;
  /** Indica que a edição só está disponível na aba atual. */
  somenteNestaSessao: boolean;
};

/** Entradas para criar o store de um restaurante. */
type PropsStore = {
  /** Conta autenticada no servidor. */
  usuario: UsuarioPainel;
  /** Estado publicado que serve de ponto de partida. */
  base: DadosPainel;
  /** Telas que recebem a edição local. */
  children: ReactNode;
};

const ContextoPainel = createContext<StorePainel | null>(null);

/** A disponibilidade do navegador muda somente durante a hidratação. */
function inscreverNavegador() {
  return () => {};
}

/** Disponibiliza o store depois da hidratação, com escopo por restaurante. */
export function PainelProvider(props: PropsStore) {
  const hidratado = useSyncExternalStore(inscreverNavegador, () => true, () => false);
  return hidratado
    ? <StoreLocal key={props.usuario.restauranteSlug} {...props} />
    : <p role="status">Carregando edições neste navegador…</p>;
}

/** Mantém os arquivos em memória e persiste as demais alterações após cada operação. */
function StoreLocal({ usuario, base, children }: PropsStore) {
  const { restauranteSlug } = usuario;
  const [dados, setDados] = useState(() => {
    try {
      return lerStorePainel(usuario, restauranteSlug, base, window.localStorage);
    } catch {
      return base;
    }
  });
  const [somenteNestaSessao, setSomenteNestaSessao] = useState(false);
  const urls = useRef(new Set<string>());
  const dadosAtuais = useRef(dados);

  useEffect(() => {
    const arquivos = urls.current;
    return () => {
      for (const url of arquivos) URL.revokeObjectURL(url);
      arquivos.clear();
    };
  }, []);

  /** Aplica CRUD e atualiza a cópia persistida se o navegador permitir. */
  function editar(edicao: EdicaoPainel) {
    let alterado: DadosPainel;
    try {
      alterado = aplicarEdicao(usuario, restauranteSlug, dadosAtuais.current, edicao);
    } catch (erro) {
      return erro instanceof Error ? erro.message : "A edição não pôde ser salva.";
    }
    dadosAtuais.current = alterado;
    setDados(alterado);
    try {
      gravarStorePainel(usuario, restauranteSlug, alterado, base, window.localStorage);
      setSomenteNestaSessao(false);
    } catch {
      setSomenteNestaSessao(true);
    }
  }

  /** Cria e registra uma URL de objeto de propriedade do painel. */
  function registrarArquivo(arquivo: Blob) {
    const url = URL.createObjectURL(arquivo);
    urls.current.add(url);
    return url;
  }

  /** Copia um arquivo do editor, que pode revogar sua própria URL ao fechar. */
  async function lerArquivoDoEditor(url?: string) {
    if (!url?.startsWith("blob:") || urls.current.has(url)) return undefined;
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error("Arquivo do editor indisponível.");
    return resposta.blob();
  }

  /** Retém os arquivos temporários do editor pelo tempo de vida do painel. */
  async function reterModelo(modelo: Modelo3D): Promise<Modelo3D> {
    const [glb, poster, usdz] = await Promise.all([
      lerArquivoDoEditor(modelo.glbUrl), lerArquivoDoEditor(modelo.posterUrl), lerArquivoDoEditor(modelo.usdzUrl),
    ]);
    return {
      ...modelo,
      glbUrl: glb ? registrarArquivo(glb) : modelo.glbUrl,
      posterUrl: poster ? registrarArquivo(poster) : modelo.posterUrl,
      usdzUrl: usdz ? registrarArquivo(usdz) : modelo.usdzUrl,
    };
  }

  return <ContextoPainel.Provider value={{ dados, editar, carregarImagem: registrarArquivo, reterModelo, somenteNestaSessao }}>
    {children}
  </ContextoPainel.Provider>;
}

/** Lê o store do restaurante que envolve a tela atual. */
export function usePainel() {
  const store = useContext(ContextoPainel);
  if (!store) throw new Error("O editor precisa do store do painel.");
  return store;
}
