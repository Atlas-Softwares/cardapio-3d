import type { NextConfig } from "next";
import { montarCabecalhosSeguranca } from "./src/shared/config/seguranca";

const nextConfig: NextConfig = {
  cacheComponents: true,
  reactCompiler: true,
  poweredByHeader: false,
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
