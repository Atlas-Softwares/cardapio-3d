// Estado falso do roteador do Next, compartilhado entre o setup e os testes.
// Os testes alteram `navigationMock.pathname`/`searchParams` para simular a URL
// e conferem `navigationMock.router.push` para verificar navegações.
import { vi } from "vitest";

// Valores atuais lidos pelos hooks mockados (usePathname, useSearchParams, useRouter).
export const navigationMock = {
  pathname: "/",
  searchParams: new URLSearchParams(),
  router: {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  },
};

/** Volta a URL simulada para "/" sem parâmetros (chamado após cada teste). */
export function resetNavigationMock() {
  navigationMock.pathname = "/";
  navigationMock.searchParams = new URLSearchParams();
}

/** Atalho para simular a URL atual. Ex.: setUrl("/catalogo", "busca=aurora") */
export function setUrl(pathname: string, search = "") {
  navigationMock.pathname = pathname;
  navigationMock.searchParams = new URLSearchParams(search);
}
