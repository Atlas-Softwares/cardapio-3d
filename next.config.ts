import type { NextConfig } from "next";

/**
 * Headers de segurança aplicados a todas as rotas.
 * A CSP fica para a onda de segurança (o model-viewer usa blob:, workers e
 * decodificadores externos; ela precisa ser testada com o AR no aparelho).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Câmera e WebXR liberados só para o próprio site: o AR na página depende deles.
  {
    key: "Permissions-Policy",
    value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  reactCompiler: true,
  poweredByHeader: false,
  experimental: {
    // Dois modelos de até 15 MB e a sobrecarga do formulário.
    serverActions: { bodySizeLimit: 31_000_000 },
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
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
