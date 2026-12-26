// Preparação executada antes de cada arquivo de teste.
// 1. Matchers do Testing Library (toBeInTheDocument, toHaveValue...).
// 2. Mocks do Next.js (roteador, Link e Image não funcionam fora do Next).
// 3. Polyfills de APIs que o jsdom não implementa (<dialog>, scrollTo).
// 4. Caminho do banco modelo dos testes com PGlite (globalSetup).
import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { createElement, type AnchorHTMLAttributes, type ImgHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { afterEach, inject, vi } from "vitest";

import { navigationMock, resetNavigationMock } from "./navigation-mock";

// Banco modelo do globalSetup (src/test/pglite-modelo.ts), lido por src/server/db/cliente.ts.
// Sem o globalSetup, fica vazio e cada arquivo cria o PGlite do zero, como antes.
process.env.CARDAPIO_PGLITE_MODELO = inject("pgliteModelo") ?? "";

// Desmonta o que foi renderizado e zera os mocks entre um teste e outro.
afterEach(() => {
  cleanup();
  resetNavigationMock();
  vi.clearAllMocks();
});

// --- next/navigation: roteador, URL atual e parâmetros controláveis pelos testes ---
vi.mock("next/navigation", () => ({
  useRouter: () => navigationMock.router,
  usePathname: () => navigationMock.pathname,
  useSearchParams: () => navigationMock.searchParams,
}));

/**
 * Copia as props removendo as chaves informadas (props exclusivas do Next
 * que o elemento HTML não aceita, como prefetch e onNavigate).
 */
function omitProps<T extends object>(props: T, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(props).filter(([key]) => !keys.includes(key)));
}

// --- next/link: vira um <a> comum (mantém href e onClick) ---
// Como no Next, o clique também chama onNavigate (ex.: fechar o menu mobile).
vi.mock("next/link", () => ({
  default: (
    props: AnchorHTMLAttributes<HTMLAnchorElement> & {
      href: string;
      children: ReactNode;
      prefetch?: boolean;
      onNavigate?: () => void;
    },
  ) =>
    createElement(
      "a",
      {
        ...omitProps(props, ["children", "prefetch", "onNavigate", "onClick"]),
        onClick: (event: MouseEvent<HTMLAnchorElement>) => {
          props.onClick?.(event);
          props.onNavigate?.();
        },
      },
      props.children,
    ),
}));

// --- next/image: vira um <img> comum ---
vi.mock("next/image", () => ({
  default: (props: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) =>
    createElement("img", omitProps(props, ["priority"])),
}));

// --- <dialog>: o jsdom não implementa showModal()/close() ---
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
}

// --- matchMedia: o jsdom não implementa; simula uma tela que NÃO é desktop
//     (os testes de layout definem o valor desejado com vi.spyOn quando preciso) ---
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

// --- window.scrollTo: o jsdom só avisa "não implementado" ---
if (typeof window !== "undefined") {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
}

// --- URL.createObjectURL: o jsdom não implementa (usado nas prévias de imagem) ---
let objectUrlCounter = 0;
URL.createObjectURL = vi.fn(() => `blob:teste-${++objectUrlCounter}`);
URL.revokeObjectURL = vi.fn();
