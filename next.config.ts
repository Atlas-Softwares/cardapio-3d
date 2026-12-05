import type { NextConfig } from "next";
import { montarCabecalhosSeguranca } from "./src/shared/config/seguranca";

const nextConfig: NextConfig = {
  cacheComponents: true,
  reactCompiler: true,
  poweredByHeader: false,
  // PGlite carrega os binários WASM e o pacote de dados pelo Node.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  experimental: {
    // O build local usa um só worker por fase para acessar o PGlite em disco.
    ...(process.env.CARDAPIO_BANCO_LOCAL === "1" ? { cpus: 1 } : {}),
    // Dois modelos de até 15 MB, capa de 5 MB e margem para o multipart.
    serverActions: { bodySizeLimit: 36_000_000 },
    proxyClientMaxBodySize: 36_000_000,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /** Aplica os headers de segurança em todas as rotas. */
  async headers() {
    return [{ source: "/:path*", headers: montarCabecalhosSeguranca(process.env.NODE_ENV) }];
  },
};

export default nextConfig;
