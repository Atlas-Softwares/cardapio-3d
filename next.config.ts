import type { NextConfig } from "next";
import { montarCabecalhosSeguranca } from "./src/shared/config/seguranca";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Sem este valor, depois de um updateTag (qualquer edição no painel) a navegação pelo
  // card para um prato quebrava com React #412: o RSC chegava só com a casca, sem a página.
  // O Next 16 recomenda ligar junto com cacheComponents (guia adopting-partial-prefetching).
  partialPrefetching: true,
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
    return [
      { source: "/:path*", headers: montarCabecalhosSeguranca(process.env.NODE_ENV) },
      // DECISÃO: os modelos estáticos têm nomes estáveis, então o cache tem validade limitada.
      { source: "/modelos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
      // Ambientes de luz do 3D (HDR em public/ambientes): o nome muda a cada troca, então cache de 1 ano.
      { source: "/ambientes/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
