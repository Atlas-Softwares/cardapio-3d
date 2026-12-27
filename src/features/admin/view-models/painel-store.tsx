"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { limparArquivosSessao } from "@/features/admin-modelo-3d/services/arquivos-sessao";
import type { DadosPainel, EdicaoPainel } from "../models/painel";
import { editarPainel, motivoDoEnvioRecusado } from "../services/acoes-painel";
import { arquivosDaEdicao, enviarArquivosDaEdicao } from "../services/envio-direto";

/** Dados carregados do banco e rascunhos temporários da aba. */
type StorePainel = {
  /** Último estado confirmado pelo servidor. */
  dados: DadosPainel;
  /** Envia uma edição para o restaurante ativo. */
  editar: (edicao: EdicaoPainel) => Promise<string | undefined>;
  /** Cria a prévia de um arquivo selecionado. */
  carregarImagem: (arquivo: File) => string;
  /** Identifica uma gravação em andamento. */
  salvando: boolean;
};

/** Entradas do painel autenticado. */
type PropsStore = {
  /** Cadastro inicial autorizado. */
  base: DadosPainel;
  /** Conteúdo da administração. */
  children: ReactNode;
  /** Envia os arquivos direto ao Vercel Blob antes de salvar (produção). */
  envioDireto?: boolean;
};

const ContextoPainel = createContext<StorePainel | null>(null);

/** Apaga as cópias criadas pela versão anterior em qualquer passagem pelo painel. */
export function useLimparDadosLocaisAntigos() {
  useEffect(() => {
    try {
      const storage = window.localStorage;
      for (let indice = storage.length - 1; indice >= 0; indice--) {
        const chave = storage.key(indice);
        if (chave?.startsWith("cardapio3d:painel:v1:")) storage.removeItem(chave);
      }
    } catch {
      // O painel funciona mesmo com o armazenamento do navegador bloqueado.
    }
  }, []);
}

/** Mantém o resultado confirmado e revoga prévias locais ao sair ou trocar de restaurante. */
export function PainelProvider({ base, children, envioDireto = false }: PropsStore) {
  const [atualizado, setAtualizado] = useState<DadosPainel>();
  const [salvando, setSalvando] = useState(false);
  const ocupado = useRef(false);
  const urls = useRef(new Set<string>());
  const slug = base.restaurante.slug;
  useLimparDadosLocaisAntigos();

  useEffect(() => {
    const arquivos = urls.current;
    return () => {
      limparArquivosSessao(slug);
      for (const url of arquivos) URL.revokeObjectURL(url);
      arquivos.clear();
    };
  }, [slug]);

  /** Envia a mutação e atualiza a tela com o resultado autorizado do banco. */
  async function editar(edicao: EdicaoPainel) {
    if (ocupado.current) return "Aguarde a alteração anterior terminar.";
    ocupado.current = true;
    setSalvando(true);
    try {
      let pedido;
      try {
        pedido = envioDireto ? await enviarArquivosDaEdicao(slug, edicao) : edicao;
      } catch {
        // O SDK do Blob esconde a resposta do servidor: pergunta se foi o limite de envios.
        const anexos = arquivosDaEdicao(edicao);
        const motivo = await motivoDoEnvioRecusado(slug, anexos.length, anexos.reduce((soma, { size }) => soma + size, 0))
          .catch(() => undefined);
        return motivo ?? "Não foi possível enviar o arquivo. Confira a conexão e tente de novo.";
      }
      const resultado = await editarPainel(slug, pedido);
      if (resultado.dados) setAtualizado(resultado.dados);
      return resultado.erro;
    } catch {
      return "Não foi possível salvar. Confira a conexão e o tamanho dos arquivos.";
    } finally {
      ocupado.current = false;
      setSalvando(false);
    }
  }

  /** Cria uma prévia da imagem que será enviada ao servidor. */
  function carregarImagem(arquivo: File) {
    const url = URL.createObjectURL(arquivo);
    urls.current.add(url);
    return url;
  }

  return <ContextoPainel.Provider value={{ dados: atualizado ?? base, editar, carregarImagem, salvando }}>
    {children}
  </ContextoPainel.Provider>;
}

/** Lê o cadastro e as operações do restaurante ativo. */
export function usePainel() {
  const store = useContext(ContextoPainel);
  if (!store) throw new Error("O editor precisa do contexto do painel.");
  return store;
}
