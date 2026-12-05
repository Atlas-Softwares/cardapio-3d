import { createRequire, registerHooks } from "node:module";

/** Carrega os arquivos .env com a mesma precedência do aplicativo Next.js. */
export function carregarAmbienteBanco() {
  const exigirDoNext = createRequire(import.meta.resolve("next/package.json"));
  const { loadEnvConfig } = exigirDoNext("@next/env");
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
}

// A execução pelo Node já está no servidor, fora do compilador do Next.js.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return nextResolve("next/dist/compiled/server-only/empty.js", context);
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.endsWith(".ts") &&
        !/\.[a-z]+$/i.test(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});
