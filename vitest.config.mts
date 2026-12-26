// Configuração dos testes unitários (Vitest).
// Rodar: `npm test` (uma vez) ou `npm run test:watch` (reexecuta ao salvar).
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/** Suítes que acessam a semente pelo serviço público, incluindo consumidores do painel. */
const testesCatalogo = [
  "src/app/page.test.tsx",
  "src/app/*/rotas.test.tsx",
  "src/features/cardapio/services/cardapio-service.test.ts",
  "src/features/admin/services/painel.test.ts",
  "src/features/admin/views/painel-view.test.tsx",
];

export default defineConfig({
  // Transforma JSX/TSX dos componentes React.
  plugins: [react()],

  resolve: {
    // Mesmo atalho do tsconfig: "@/..." aponta para "src/...".
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url)),
    },
  },

  test: {
    // jsdom simula o navegador (document, window, eventos).
    environment: "jsdom",

    // Mocks do Next.js, polyfills e matchers extras (toBeInTheDocument...).
    setupFiles: ["./src/test/setup.ts"],

    // Banco migrado uma vez por execução; cada arquivo carrega a cópia (ver src/test/pglite-modelo.ts).
    globalSetup: ["./src/test/pglite-modelo.ts"],

    // Os testes ficam ao lado do código: arquivo.test.ts(x).
    projects: [
      {
        extends: true,
        test: { name: "unitarios", include: ["src/**/*.test.{ts,tsx}"], exclude: testesCatalogo },
      },
      {
        extends: true,
        test: {
          name: "catalogo-pglite",
          include: testesCatalogo,
          setupFiles: ["./src/test/setup.ts", "./src/test/setup-cardapio-db.ts"],
        },
      },
    ],

    // Testes de tela digitam vários campos; com a suíte rodando em paralelo
    // (OneDrive/Windows), 5s padrão é pouco. 15s evita falsos "timeout".
    testTimeout: 15000,

    // Estilos não importam nos testes; ignorá-los deixa tudo mais rápido.
    css: false,

    // Cobertura: `npm run test:coverage` mede quais linhas de src/ os
    // testes executam (relatório no terminal e em coverage/index.html).
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/**/*.d.ts"],
      reporter: ["text-summary", "text", "html"],
      // Percentuais inteiros imediatamente abaixo da cobertura medida na onda 5.
      thresholds: { statements: 93, branches: 89, functions: 94, lines: 95 },
    },
  },
});
