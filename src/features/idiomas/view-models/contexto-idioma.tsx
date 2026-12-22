"use client";

// Idioma escolhido no cardápio público, compartilhado pelo cabeçalho e pelas páginas.
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { DICIONARIOS, type Dicionario } from "../models/dicionario";
import { CHAVE_IDIOMA_ABA, escolherIdioma, LANG_HTML, type Idioma, type IdiomaExtra } from "../models/idiomas";

/** O que as telas recebem do contexto. */
export type ContextoIdioma = {
  /** Idioma atual. */
  idioma: Idioma;
  /** Textos fixos no idioma atual. */
  t: Dicionario;
  /** Idiomas extras ligados pelo restaurante (vazio = só português, sem seletor). */
  habilitados: readonly IdiomaExtra[];
  /** Troca o idioma e lembra na aba. */
  trocar: (idioma: Idioma) => void;
};

/** Fora do cardápio (painel, testes, /prova-ar) tudo fica em português. */
const PADRAO: ContextoIdioma = { idioma: "pt", t: DICIONARIOS.pt, habilitados: [], trocar: () => {} };

const Contexto = createContext<ContextoIdioma>(PADRAO);

/** Evento disparado quando o cliente troca o idioma (avisa quem lê a escolha). */
const EVENTO_TROCA = "cardapio:idioma-trocado";

/** Escolha feita nesta página quando o navegador bloqueia o armazenamento da aba. */
let escolhaEmMemoria: Idioma | null = null;

/** Lê o idioma guardado na aba, tolerando navegador que bloqueia o armazenamento. */
function lerDaAba(): string | null {
  try {
    return sessionStorage.getItem(CHAVE_IDIOMA_ABA);
  } catch {
    return escolhaEmMemoria;
  }
}

/** Guarda o idioma na aba, tolerando navegador que bloqueia o armazenamento. */
function guardarNaAba(idioma: Idioma) {
  try {
    sessionStorage.setItem(CHAVE_IDIOMA_ABA, idioma);
  } catch {
    // Sem armazenamento, a escolha fica só em memória até recarregar a página.
    escolhaEmMemoria = idioma;
  }
}

/** Valor de ?lang na URL atual (null sem o parâmetro). */
function lerParametro(): string | null {
  return new URLSearchParams(window.location.search).get("lang");
}

/** Assina as trocas de idioma feitas pelo seletor. */
function assinarTrocas(avisar: () => void) {
  window.addEventListener(EVENTO_TROCA, avisar);
  return () => window.removeEventListener(EVENTO_TROCA, avisar);
}

/** No servidor e na hidratação o cardápio sai em português (HTML estático em cache). */
function idiomaNoServidor(): Idioma {
  return "pt";
}

/** Props do provedor. */
type PropsProvedorIdioma = {
  /** Idiomas extras ligados pelo restaurante. */
  habilitados: readonly IdiomaExtra[];
  /** Cabeçalho e páginas do restaurante. */
  children: ReactNode;
};

/**
 * Escolhe e guarda o idioma do cardápio e marca o `lang` do conteúdo.
 * DECISÃO: o HTML pré-renderizado sai em português (uma entrada de cache por restaurante, com as
 * traduções no mesmo payload, sem quebrar o `use cache`); o idioma é aplicado logo após a hidratação.
 * Com `?lang=` válido na URL, o idioma também fica guardado na aba para as próximas páginas.
 */
export function ProvedorIdioma({ habilitados, children }: PropsProvedorIdioma) {
  // A lista chega como array novo a cada render do layout: a chave estável é o texto dela.
  const chaveHabilitados = habilitados.join(",");

  /** Idioma do cliente: ?lang, depois a aba, depois o navegador; só vale o que está ligado. */
  const lerIdiomaDoCliente = useCallback((): Idioma => escolherIdioma({
    parametro: lerParametro(),
    guardado: lerDaAba(),
    preferidos: navigator.languages ?? [],
    habilitados: chaveHabilitados ? (chaveHabilitados.split(",") as IdiomaExtra[]) : [],
  }), [chaveHabilitados]);

  // DECISÃO: useSyncExternalStore em vez de estado + efeito: o idioma vem de fontes do navegador
  // (URL, aba, preferências) e o React troca do "pt" do servidor para o do cliente na hidratação.
  const idioma = useSyncExternalStore(assinarTrocas, lerIdiomaDoCliente, idiomaNoServidor);

  // Link com ?lang válido: lembra na aba para as próximas páginas, que abrem sem o parâmetro.
  useEffect(() => {
    if (lerParametro() !== null && idioma !== "pt") guardarNaAba(idioma);
  }, [idioma]);

  useEffect(() => {
    const raiz = document.documentElement;
    const anterior = raiz.lang;
    raiz.lang = LANG_HTML[idioma];
    return () => { raiz.lang = anterior; };
  }, [idioma]);

  const valor = useMemo<ContextoIdioma>(() => ({
    idioma,
    t: DICIONARIOS[idioma],
    habilitados,
    trocar(novo) {
      guardarNaAba(novo);
      // A escolha manual vale mais que o link: tira o ?lang para não voltar ao recarregar.
      const url = new URL(window.location.href);
      if (url.searchParams.has("lang")) {
        url.searchParams.delete("lang");
        window.history.replaceState(window.history.state, "", url);
      }
      window.dispatchEvent(new Event(EVENTO_TROCA));
    },
  }), [idioma, habilitados]);

  return (
    <Contexto value={valor}>
      {/* `contents` não cria caixa: o layout e o cabeçalho fixo continuam iguais. */}
      <div lang={LANG_HTML[idioma]} className="contents">{children}</div>
    </Contexto>
  );
}

/** Idioma e textos atuais; fora do provedor, português. */
export function useIdioma(): ContextoIdioma {
  return useContext(Contexto);
}
