import "server-only";
import { armazenamento } from "./local";

/**
 * Resolve a URL pública de um arquivo 3D gravado no banco.
 * Aceita os dois formatos que existem hoje:
 * - caminho estático da semente de demonstração (`/modelos/<restaurante>/<nome>.glb|usdz`),
 *   servido direto de `public/`, e só da pasta do próprio restaurante;
 * - chave versionada de upload (`<restauranteId>/<produtoId>/<sha256>.<ext>`), servida pelo armazenamento.
 * Usado pelo cardápio público e pelo painel, para os dois lerem a semente sem erro.
 */
export function urlModelo(chave: string, restauranteSlug: string, formato: "glb" | "usdz"): string {
  const prefixo = `/modelos/${restauranteSlug}/`;
  if (chave.startsWith(prefixo) && /^[\w-]+\.(glb|usdz)$/.test(chave.slice(prefixo.length)) &&
      chave.endsWith(`.${formato}`)) return chave;
  return armazenamento.url(chave);
}
