import { describe, expect, it } from "vitest";
import { montarCabecalhosSeguranca } from "./seguranca";

/** Obtém as diretivas da CSP com as fontes de cada uma. */
function lerDiretivas(ambiente: string | undefined) {
  const header = montarCabecalhosSeguranca(ambiente).find(({ key }) => key === "Content-Security-Policy")!;
  return Object.fromEntries(header.value.split("; ").map((diretiva) => {
    const [nome, ...fontes] = diretiva.split(" ");
    return [nome, fontes];
  }));
}

describe("cabeçalhos de segurança", () => {
  it("emite a política de produção com fontes locais e sem origens externas", () => {
    expect(lerDiretivas("production")).toEqual({
      "default-src": ["'self'"],
      "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"],
      "script-src-attr": ["'none'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "img-src": ["'self'", "blob:", "data:", "https://*.private.blob.vercel-storage.com"],
      "font-src": ["'self'"],
      "connect-src": ["'self'", "blob:", "data:", "https://vercel.com/api/blob", "https://*.private.blob.vercel-storage.com"],
      "worker-src": ["'self'", "blob:"],
      "media-src": ["'self'", "blob:"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
      "upgrade-insecure-requests": [],
    });
    expect(montarCabecalhosSeguranca("production")).toContainEqual({
      key: "Strict-Transport-Security", value: "max-age=31536000",
    });
  });

  it.each(["production", "development", "test"])("bloqueia atributos de evento inline em %s (onerror=, onclick=)", (ambiente) => {
    // unsafe-inline continua no script-src por causa dos dados do RSC no shell estático
    // (ver DECISÃO em seguranca.ts); os atributos de evento ficam bloqueados à parte.
    expect(lerDiretivas(ambiente)["script-src-attr"]).toEqual(["'none'"]);
  });

  it("permite eval em desenvolvimento e preserva o HTTP local", () => {
    const diretivas = lerDiretivas("development");
    expect(diretivas["script-src"]).toContain("'unsafe-eval'");
    expect(diretivas).not.toHaveProperty("upgrade-insecure-requests");
    expect(montarCabecalhosSeguranca("development").some(({ key }) => key === "Strict-Transport-Security")).toBe(false);
  });

  it.each(["test", undefined])("não ativa regras de dev ou produção em %s", (ambiente) => {
    const diretivas = lerDiretivas(ambiente);
    expect(diretivas["script-src"]).not.toContain("'unsafe-eval'");
    expect(diretivas).not.toHaveProperty("upgrade-insecure-requests");
    expect(montarCabecalhosSeguranca(ambiente).some(({ key }) => key === "Strict-Transport-Security")).toBe(false);
  });

  it("mantém as proteções existentes e as permissões de AR da própria origem", () => {
    expect(montarCabecalhosSeguranca("production")).toEqual(expect.arrayContaining([
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()" },
    ]));
  });
});
