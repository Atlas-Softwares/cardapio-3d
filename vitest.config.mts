// Configuração dos testes unitários (Vitest).
// Rodar: `npm test` (uma vez) ou `npm run test:watch` (reexecuta ao salvar).
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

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

    // Os testes ficam ao lado do código: arquivo.test.ts(x).
    include: ["src/**/*.test.{ts,tsx}"],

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
    },
  },
});
